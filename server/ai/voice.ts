import { z } from 'zod';
import type { SupportedLanguage } from '../../src/types';
import { resolveApiKeys, type ServerConfig } from '../config';
import { ApiError } from '../errors';
import { speakRequest, transcribeQuery } from '../validation';
import { createGeminiKeyPool, providerError, type Generate, type GeneratorOptions } from './gemini';

export const maxVoiceBytes = 4 * 1024 * 1024;

const ALLOWED_AUDIO_MIMES: Record<string, string> = {
  'audio/webm': 'audio/webm',
  'audio/ogg': 'audio/ogg',
  'audio/mp4': 'audio/mp4',
  'audio/mpeg': 'audio/mpeg',
  'audio/mp3': 'audio/mpeg',
  'audio/wav': 'audio/wav',
  'audio/x-wav': 'audio/wav',
  'audio/aac': 'audio/aac',
  'audio/flac': 'audio/flac',
};

const LANGUAGE_LABELS: Record<SupportedLanguage, string> = {
  en: 'English',
  si: 'Sinhala (සිංහල)',
  ta: 'Tamil (தமிழ்)',
};

const transcriptSchema = z.strictObject({
  transcript: z.string().max(1200),
  detectedLanguage: z.enum(['en', 'si', 'ta']),
});

export type SynthesizeSpeech = (request: {
  text: string;
  language: SupportedLanguage;
  voice?: 'Kore' | 'Puck';
}) => Promise<{ audio: Buffer; mimeType: string }>;

/** Validates raw recorded audio bytes and normalized MIME type before sending to Gemini. */
export function validateAudioBytes(bytes: unknown, contentType: string | undefined) {
  const baseMime = contentType?.split(';')[0].trim().toLowerCase();
  const normalizedMime = baseMime ? ALLOWED_AUDIO_MIMES[baseMime] : undefined;
  if (!normalizedMime) {
    throw new ApiError(415, 'UNSUPPORTED_AUDIO', 'Record audio in WebM, OGG, MP4, MP3, or WAV format.');
  }
  if (!Buffer.isBuffer(bytes) || bytes.length > maxVoiceBytes) {
    throw new ApiError(413, 'AUDIO_TOO_LARGE', 'Keep voice recordings under 4 MiB.');
  }
  if (bytes.length < 64) {
    throw new ApiError(400, 'INVALID_AUDIO', 'The recording is too short or empty. Try speaking again.');
  }
  return { bytes, mime: normalizedMime };
}

/** Wraps raw linear PCM audio bytes in a standard 44-byte RIFF/WAVE header. */
export function pcmToWavBuffer(pcm: Buffer, sampleRate = 24_000, channels = 1, bitDepth = 16): Buffer {
  const header = Buffer.alloc(44);
  const byteRate = sampleRate * channels * (bitDepth / 8);
  const blockAlign = channels * (bitDepth / 8);

  header.write('RIFF', 0);
  header.writeUInt32LE(36 + pcm.length, 4);
  header.write('WAVE', 8);
  header.write('fmt ', 12);
  header.writeUInt32LE(16, 16);
  header.writeUInt16LE(1, 20);
  header.writeUInt16LE(channels, 22);
  header.writeUInt32LE(sampleRate, 24);
  header.writeUInt32LE(byteRate, 28);
  header.writeUInt16LE(blockAlign, 32);
  header.writeUInt16LE(bitDepth, 34);
  header.write('data', 36);
  header.writeUInt32LE(pcm.length, 40);
  return Buffer.concat([header, pcm]);
}

function parseSampleRate(mimeType: string | undefined): number {
  const match = mimeType?.match(/rate=(\d+)/i);
  const parsed = match ? Number(match[1]) : 24_000;
  return Number.isFinite(parsed) && parsed >= 8_000 && parsed <= 96_000 ? parsed : 24_000;
}

/** Transcribes spoken Sinhala, Tamil, or English audio using the server Gemini generator. */
export async function transcribeAudio(
  query: unknown,
  body: unknown,
  contentType: string | undefined,
  generate: Generate
): Promise<{ transcript: string; language: SupportedLanguage }> {
  const { language } = transcribeQuery.parse(query);
  const { bytes, mime } = validateAudioBytes(body, contentType);
  const prompt = language
    ? `Transcribe this spoken question verbatim in ${LANGUAGE_LABELS[language]}. Use standard Sinhala Unicode script for Sinhala, Tamil Unicode script for Tamil, or Latin script for English. Do not answer the question. If there is no clear speech, return an empty transcript.`
    : 'Detect whether the speaker is speaking Sinhala, Tamil, or English and transcribe the spoken question verbatim in that language script (Sinhala Unicode for si, Tamil Unicode for ta, Latin for en). Do not answer the question. If there is no clear speech, return an empty transcript.';

  const raw = await generate({
    task: 'transcribe',
    schema: transcriptSchema,
    instructions:
      'You are an accurate speech-to-text transcriber for Sri Lankan civic service questions in Sinhala (si), Tamil (ta), and English (en). Return only the verbatim transcription and detected language.',
    parts: [
      { inlineData: { mimeType: mime, data: bytes.toString('base64') } },
      { text: prompt },
    ],
  });

  const parsed = transcriptSchema.safeParse(raw);
  if (!parsed.success) {
    throw new ApiError(502, 'AI_OUTPUT_INVALID', 'Gemini did not return a usable transcription. Try again.');
  }
  return {
    transcript: parsed.data.transcript.trim(),
    language: language ?? parsed.data.detectedLanguage,
  };
}

const MAX_SERVER_TTS_CACHE = 24;

/** Builds a Gemini-backed speech synthesizer supporting Sinhala, Tamil, and English text. */
export function createSpeechSynthesizer(config: ServerConfig, options: GeneratorOptions = {}): SynthesizeSpeech {
  const keys = resolveApiKeys(config).voice;
  const keyPool = createGeminiKeyPool(options);

  const baseCandidates = [
    ...new Set([
      config.GEMINI_TTS_MODEL,
      'gemini-3.8-flash-tts',
      'gemini-3.8-flash-lite-tts',
      'gemini-2.5-flash-preview-tts',
    ]),
  ];
  let preferredModel: string | undefined;
  const audioCache = new Map<string, { audio: Buffer; mimeType: string }>();

  return async (payload) => {
    const { text, language, voice } = speakRequest.parse(payload);
    const chosenVoice = voice ?? 'Kore';
    const cacheKey = `${chosenVoice}:${language}:${text}`;
    const cached = audioCache.get(cacheKey);
    if (cached) {
      return cached;
    }

    const rotatedKeys = keyPool.rotate(keys);
    const orderedCandidates = preferredModel
      ? [preferredModel, ...baseCandidates.filter((m) => m !== preferredModel)]
      : baseCandidates;

    let lastError: ApiError | undefined;

    for (const model of orderedCandidates) {
      try {
        const promptText = model.includes('2.5-flash')
          ? `Read the following text aloud verbatim without adding any extra words:\n${text}`
          : text;
        const inline = await keyPool.tryModel(rotatedKeys, model, async (client) => {
          const result = await client.models.generateContent({
            model,
            contents: [{ role: 'user', parts: [{ text: promptText }] }],
            config: {
              responseModalities: ['AUDIO'],
              speechConfig: {
                voiceConfig: {
                  prebuiltVoiceConfig: {
                    voiceName: chosenVoice,
                  },
                },
              },
              abortSignal: AbortSignal.timeout(27_000),
            },
          });
          const part = result.candidates?.[0]?.content?.parts?.find((item) => item.inlineData?.data);
          if (!part?.inlineData?.data) {
            throw new ApiError(502, 'AI_OUTPUT_INVALID', 'Gemini did not return spoken audio. Try again.');
          }
          return { data: part.inlineData.data, mimeType: part.inlineData.mimeType };
        });
        const rawAudio = Buffer.from(inline.data, 'base64');
        const mime = inline.mimeType?.toLowerCase() ?? '';
        const isWav =
          rawAudio.length >= 12 &&
          rawAudio.subarray(0, 4).toString('ascii') === 'RIFF' &&
          rawAudio.subarray(8, 12).toString('ascii') === 'WAVE';

        const synthesized = isWav
          ? { audio: rawAudio, mimeType: 'audio/wav' }
          : /^audio\/(mpeg|mp3|ogg|webm|aac|mp4)/.test(mime)
          ? { audio: rawAudio, mimeType: mime.split(';')[0] }
          : {
              audio: pcmToWavBuffer(rawAudio, parseSampleRate(mime)),
              mimeType: 'audio/wav',
            };

        preferredModel = model;
        if (audioCache.size >= MAX_SERVER_TTS_CACHE) {
          const oldestKey = audioCache.keys().next().value;
          if (oldestKey !== undefined) audioCache.delete(oldestKey);
        }
        audioCache.set(cacheKey, synthesized);
        return synthesized;
      } catch (error) {
        const mapped = providerError(error);
        lastError = mapped;
        // Fall through to alternate TTS models when a candidate has 0 free-tier quota (429), is missing (404), or rejects prompt shape (502)
        if (
          mapped.code === 'AI_MODEL_UNAVAILABLE' ||
          mapped.code === 'AI_RATE_LIMIT' ||
          mapped.code === 'AI_INPUT_REJECTED' ||
          mapped.code === 'AI_OUTPUT_INVALID'
        ) {
          if (preferredModel === model) preferredModel = undefined;
          continue;
        }
        throw mapped;
      }
    }

    throw lastError ?? new ApiError(503, 'AI_MODEL_UNAVAILABLE', 'The configured Gemini TTS model is unavailable.');
  };
}
