import { useCallback, useEffect, useRef, useState } from 'react';
import { CivicApiError, civicApi } from '@/src/lib/api/civicApi';
import type { SupportedLanguage } from '@/src/types';

export type VoiceInputStatus = 'idle' | 'recording' | 'transcribing';
export type VoiceSpeakerState = 'idle' | 'loading' | 'playing';

const MAX_RECORDING_SECONDS = 45;
const LIVE_PREVIEW_INTERVAL_MS = 1200;
const MAX_SPEAK_CHARS = 2000;
const MAX_AUDIO_CACHE_ENTRIES = 20;

export function normalizeTranscript(text: string): string {
  return text.trim().replace(/\s+/g, ' ');
}

export function resolveFinalTranscript(
  previewTranscript: string,
  backendTranscript: string
): { transcript: string; matchesLivePreview: boolean } {
  const cleanPreview = previewTranscript.trim();
  const cleanBackend = backendTranscript.trim();
  const transcript = cleanBackend || cleanPreview;
  const matchesLivePreview =
    Boolean(cleanPreview) &&
    Boolean(transcript) &&
    normalizeTranscript(transcript) === normalizeTranscript(cleanPreview);
  return { transcript, matchesLivePreview };
}

const RECORDING_MIME_CANDIDATES = [
  'audio/webm;codecs=opus',
  'audio/webm',
  'audio/ogg;codecs=opus',
  'audio/mp4',
];

const RECOGNITION_LANG: Record<SupportedLanguage, string> = {
  en: 'en-US',
  si: 'si-LK',
  ta: 'ta-LK',
};

const SYNTHESIS_LANG: Record<SupportedLanguage, string> = {
  en: 'en-LK',
  si: 'si-LK',
  ta: 'ta-LK',
};

interface BrowserSpeechRecognitionAlternative {
  transcript: string;
}

interface BrowserSpeechRecognitionResult {
  isFinal: boolean;
  0: BrowserSpeechRecognitionAlternative;
}

interface BrowserSpeechRecognitionEvent {
  resultIndex: number;
  results: ArrayLike<BrowserSpeechRecognitionResult>;
}

interface BrowserSpeechRecognitionErrorEvent {
  error: string;
}

interface BrowserSpeechRecognition {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  maxAlternatives: number;
  onresult: ((event: BrowserSpeechRecognitionEvent) => void) | null;
  onerror: ((event: BrowserSpeechRecognitionErrorEvent) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

type BrowserSpeechRecognitionCtor = new () => BrowserSpeechRecognition;

function getSpeechRecognitionCtor(): BrowserSpeechRecognitionCtor | undefined {
  if (typeof window === 'undefined') return undefined;
  const win = window as unknown as {
    SpeechRecognition?: BrowserSpeechRecognitionCtor;
    webkitSpeechRecognition?: BrowserSpeechRecognitionCtor;
  };
  return win.SpeechRecognition ?? win.webkitSpeechRecognition;
}

function supportsMediaRecorder(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof navigator !== 'undefined' &&
    Boolean(navigator.mediaDevices?.getUserMedia) &&
    typeof MediaRecorder !== 'undefined'
  );
}

function pickRecordingMimeType(): string | undefined {
  if (typeof MediaRecorder === 'undefined' || typeof MediaRecorder.isTypeSupported !== 'function') {
    return undefined;
  }
  return RECORDING_MIME_CANDIDATES.find((mime) => MediaRecorder.isTypeSupported(mime));
}

export function findMatchingSpeechVoice(
  voices: SpeechSynthesisVoice[],
  language: SupportedLanguage
): SpeechSynthesisVoice | undefined {
  if (language === 'si') {
    return voices.find((voice) => voice.lang.toLowerCase().startsWith('si'));
  }
  if (language === 'ta') {
    return voices.find((voice) => voice.lang.toLowerCase().startsWith('ta'));
  }
  const lowered = (lang: string) => lang.toLowerCase();
  return (
    voices.find((voice) => lowered(voice.lang) === 'en-lk') ??
    voices.find((voice) => lowered(voice.lang) === 'en-gb') ??
    voices.find((voice) => lowered(voice.lang) === 'en-us') ??
    voices.find((voice) => lowered(voice.lang).startsWith('en'))
  );
}

async function loadSpeechVoices(): Promise<SpeechSynthesisVoice[]> {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return [];
  const existing = window.speechSynthesis.getVoices();
  if (existing.length > 0) return existing;
  return new Promise((resolve) => {
    let settled = false;
    const finish = () => {
      if (settled) return;
      settled = true;
      window.speechSynthesis.removeEventListener('voiceschanged', finish);
      resolve(window.speechSynthesis.getVoices());
    };
    window.speechSynthesis.addEventListener('voiceschanged', finish);
    window.setTimeout(finish, 300);
  });
}

export interface VoiceTranscriptMeta {
  matchesLivePreview: boolean;
}

export interface UseVoiceInputOptions {
  language: SupportedLanguage;
  autoDetectLanguage: boolean;
  aiConfigured: boolean | null;
  onTranscript: (
    text: string,
    detectedLanguage?: SupportedLanguage,
    meta?: VoiceTranscriptMeta
  ) => void;
  messages: {
    unsupported: string;
    permissionDenied: string;
    noSpeech: string;
    failed: string;
  };
}

export function useVoiceInput({
  language,
  autoDetectLanguage,
  aiConfigured,
  onTranscript,
  messages,
}: UseVoiceInputOptions) {
  const [status, setStatus] = useState<VoiceInputStatus>('idle');
  const [elapsedSec, setElapsedSec] = useState(0);
  const [audioLevel, setAudioLevel] = useState(0);
  const [interimTranscript, setInterimTranscript] = useState('');
  const [error, setError] = useState('');
  const [forceBrowserStt, setForceBrowserStt] = useState(false);

  const recorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const meterRafRef = useRef<number | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<number | null>(null);
  const previewTimerRef = useRef<number | null>(null);
  const previewAbortRef = useRef<AbortController | null>(null);
  const previewInFlightRef = useRef(false);
  const lastPreviewChunkCountRef = useRef(0);
  const lastPreviewTranscriptRef = useRef('');
  const hasLiveBrowserPreviewRef = useRef(false);
  const abortRef = useRef<AbortController | null>(null);
  const recognitionRef = useRef<BrowserSpeechRecognition | null>(null);
  const previewRecognitionRef = useRef<BrowserSpeechRecognition | null>(null);
  const canceledRef = useRef(false);
  const onTranscriptRef = useRef(onTranscript);
  onTranscriptRef.current = onTranscript;
  const messagesRef = useRef(messages);
  messagesRef.current = messages;

  const canRecord = supportsMediaRecorder();
  const hasBrowserStt = Boolean(getSpeechRecognitionCtor());
  const supported = canRecord || hasBrowserStt;

  const clearTimer = () => {
    if (timerRef.current !== null) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (previewTimerRef.current !== null) {
      window.clearInterval(previewTimerRef.current);
      previewTimerRef.current = null;
    }
  };

  const stopMeter = () => {
    if (meterRafRef.current !== null) {
      cancelAnimationFrame(meterRafRef.current);
      meterRafRef.current = null;
    }
    if (audioCtxRef.current) {
      void audioCtxRef.current.close().catch(() => {});
      audioCtxRef.current = null;
    }
    setAudioLevel(0);
  };

  const startMeter = (stream: MediaStream) => {
    if (typeof window === 'undefined') return;
    const AudioCtx =
      window.AudioContext ??
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    try {
      const ctx = new AudioCtx();
      const source = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 256;
      source.connect(analyser);
      const buffer = new Uint8Array(analyser.frequencyBinCount);
      audioCtxRef.current = ctx;

      let smoothed = 0;
      const sample = () => {
        if (!audioCtxRef.current) return;
        analyser.getByteTimeDomainData(buffer);
        let sumSq = 0;
        for (let i = 0; i < buffer.length; i += 1) {
          const norm = (buffer[i] - 128) / 128;
          sumSq += norm * norm;
        }
        const rms = Math.sqrt(sumSq / buffer.length);
        const target = Math.min(1, rms * 4.5);
        smoothed = smoothed * 0.65 + target * 0.35;
        setAudioLevel(smoothed);
        meterRafRef.current = requestAnimationFrame(sample);
      };
      meterRafRef.current = requestAnimationFrame(sample);
    } catch {
      // Audio meter is visual enhancement only.
    }
  };

  const releaseStream = () => {
    stopMeter();
    if (streamRef.current) {
      for (const track of streamRef.current.getTracks()) {
        track.stop();
      }
      streamRef.current = null;
    }
  };

  const stopPreviewRecognition = () => {
    if (previewRecognitionRef.current) {
      try {
        previewRecognitionRef.current.abort();
      } catch {
        // Ignore abort errors during cleanup.
      }
      previewRecognitionRef.current = null;
    }
  };

  const cancel = useCallback(() => {
    canceledRef.current = true;
    clearTimer();
    stopPreviewRecognition();
    previewAbortRef.current?.abort();
    previewAbortRef.current = null;
    previewInFlightRef.current = false;
    abortRef.current?.abort();
    abortRef.current = null;
    if (recorderRef.current && recorderRef.current.state !== 'inactive') {
      try {
        recorderRef.current.stop();
      } catch {
        // Ignore stop errors during cleanup.
      }
    }
    recorderRef.current = null;
    releaseStream();
    if (recognitionRef.current) {
      try {
        recognitionRef.current.abort();
      } catch {
        // Ignore abort errors during cleanup.
      }
      recognitionRef.current = null;
    }
    chunksRef.current = [];
    setInterimTranscript('');
    setElapsedSec(0);
    setStatus('idle');
  }, []);

  useEffect(() => cancel, [cancel]);

  const startBrowserRecognition = useCallback(() => {
    const Ctor = getSpeechRecognitionCtor();
    if (!Ctor) {
      setError(messagesRef.current.unsupported);
      return;
    }
    canceledRef.current = false;
    setError('');
    setInterimTranscript('');
    setElapsedSec(0);

    const recognition = new Ctor();
    recognition.lang = RECOGNITION_LANG[language];
    recognition.interimResults = true;
    recognition.continuous = true;
    recognition.maxAlternatives = 1;

    let finalBuffer = '';
    recognition.onresult = (event) => {
      let interim = '';
      let nextFinal = '';
      for (let i = 0; i < event.results.length; i += 1) {
        const result = event.results[i];
        const piece = result[0]?.transcript ?? '';
        if (result.isFinal) {
          nextFinal += (nextFinal ? ' ' : '') + piece.trim();
        } else {
          interim += piece;
        }
      }
      finalBuffer = nextFinal;
      const combined = [finalBuffer, interim.trim()].filter(Boolean).join(' ');
      setInterimTranscript(combined);
    };

    recognition.onerror = (event) => {
      if (canceledRef.current) return;
      if (event.error === 'not-allowed' || event.error === 'service-not-allowed') {
        setError(messagesRef.current.permissionDenied);
      } else if (event.error === 'no-speech') {
        setError(messagesRef.current.noSpeech);
      } else if (event.error !== 'aborted') {
        setError(messagesRef.current.failed);
      }
    };

    recognition.onend = () => {
      clearTimer();
      recognitionRef.current = null;
      setInterimTranscript('');
      setElapsedSec(0);
      setStatus('idle');
      if (!canceledRef.current && finalBuffer.trim()) {
        onTranscriptRef.current(finalBuffer.trim(), language);
      }
    };

    recognitionRef.current = recognition;
    setStatus('recording');
    timerRef.current = window.setInterval(() => {
      setElapsedSec((prev) => {
        const next = prev + 1;
        if (next >= MAX_RECORDING_SECONDS) {
          try {
            recognitionRef.current?.stop();
          } catch {
            // Ignore stop errors.
          }
        }
        return next;
      });
    }, 1000);

    try {
      recognition.start();
    } catch {
      clearTimer();
      recognitionRef.current = null;
      setStatus('idle');
      setError(messagesRef.current.failed);
    }
  }, [language]);

  const startRecorder = useCallback(async () => {
    if (!supportsMediaRecorder()) {
      startBrowserRecognition();
      return;
    }
    canceledRef.current = false;
    setError('');
    setInterimTranscript('');
    setElapsedSec(0);

    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    } catch (cause) {
      const name = cause instanceof Error ? cause.name : '';
      if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
        setError(messagesRef.current.permissionDenied);
      } else {
        setError(messagesRef.current.unsupported);
      }
      return;
    }

    if (canceledRef.current) {
      for (const track of stream.getTracks()) track.stop();
      return;
    }

    streamRef.current = stream;
    startMeter(stream);
    chunksRef.current = [];
    lastPreviewChunkCountRef.current = 0;
    lastPreviewTranscriptRef.current = '';
    hasLiveBrowserPreviewRef.current = false;
    const mimeType = pickRecordingMimeType();
    let recorder: MediaRecorder;
    try {
      recorder = mimeType ? new MediaRecorder(stream, { mimeType }) : new MediaRecorder(stream);
    } catch {
      releaseStream();
      setError(messagesRef.current.unsupported);
      return;
    }

    // Also attach browser SpeechRecognition as an instant word-by-word live preview when supported.
    const PreviewCtor = getSpeechRecognitionCtor();
    if (PreviewCtor) {
      try {
        const previewRec = new PreviewCtor();
        previewRec.lang = RECOGNITION_LANG[language];
        previewRec.interimResults = true;
        previewRec.continuous = true;
        previewRec.maxAlternatives = 1;
        previewRec.onresult = (event) => {
          if (canceledRef.current || recorderRef.current?.state !== 'recording') return;
          let finalPart = '';
          let interimPart = '';
          for (let i = 0; i < event.results.length; i += 1) {
            const res = event.results[i];
            const text = res[0]?.transcript ?? '';
            if (res.isFinal) {
              finalPart += (finalPart ? ' ' : '') + text.trim();
            } else {
              interimPart += text;
            }
          }
          const combined = [finalPart, interimPart.trim()].filter(Boolean).join(' ');
          if (combined) {
            hasLiveBrowserPreviewRef.current = true;
            lastPreviewTranscriptRef.current = combined;
            setInterimTranscript(combined);
          }
        };
        previewRec.onerror = () => {
          previewRecognitionRef.current = null;
        };
        previewRec.onend = () => {
          if (previewRecognitionRef.current === previewRec) {
            previewRecognitionRef.current = null;
          }
        };
        previewRecognitionRef.current = previewRec;
        previewRec.start();
      } catch {
        previewRecognitionRef.current = null;
      }
    }

    recorder.ondataavailable = (event) => {
      if (event.data.size > 0) {
        chunksRef.current.push(event.data);
      }
    };

    recorder.onstop = () => {
      clearTimer();
      stopPreviewRecognition();
      previewAbortRef.current?.abort();
      previewAbortRef.current = null;
      previewInFlightRef.current = false;
      releaseStream();
      recorderRef.current = null;
      const recordedChunks = chunksRef.current;
      const totalChunks = recordedChunks.length;
      const previewTranscript = lastPreviewTranscriptRef.current.trim();
      const unchangedSincePreview =
        !hasLiveBrowserPreviewRef.current &&
        Boolean(previewTranscript) &&
        totalChunks === lastPreviewChunkCountRef.current;
      chunksRef.current = [];
      setElapsedSec(0);

      if (canceledRef.current) {
        setInterimTranscript('');
        setStatus('idle');
        return;
      }

      if (unchangedSincePreview) {
        setInterimTranscript('');
        setStatus('idle');
        onTranscriptRef.current(previewTranscript, language, { matchesLivePreview: true });
        return;
      }

      const audioBlob = new Blob(recordedChunks, {
        type: recorder.mimeType || mimeType || 'audio/webm',
      });
      if (audioBlob.size < 64) {
        setInterimTranscript('');
        setStatus('idle');
        if (previewTranscript) {
          onTranscriptRef.current(previewTranscript, language, { matchesLivePreview: true });
          return;
        }
        setError(messagesRef.current.noSpeech);
        return;
      }

      setStatus('transcribing');
      const controller = new AbortController();
      abortRef.current = controller;

      void civicApi
        .transcribeAudio(audioBlob, autoDetectLanguage ? undefined : language, controller.signal)
        .then((result) => {
          if (canceledRef.current) return;
          const { transcript: finalText, matchesLivePreview } = resolveFinalTranscript(
            previewTranscript,
            result.transcript
          );
          if (!finalText) {
            setError(messagesRef.current.noSpeech);
            return;
          }
          onTranscriptRef.current(finalText, result.language, { matchesLivePreview });
        })
        .catch((cause) => {
          if (canceledRef.current || (cause instanceof Error && cause.name === 'AbortError')) return;
          if (cause instanceof CivicApiError && cause.code === 'AI_NOT_CONFIGURED' && hasBrowserStt) {
            setForceBrowserStt(true);
          }
          if (previewTranscript) {
            onTranscriptRef.current(previewTranscript, language, { matchesLivePreview: true });
            return;
          }
          setError(cause instanceof Error ? cause.message : messagesRef.current.failed);
        })
        .finally(() => {
          abortRef.current = null;
          setInterimTranscript('');
          setStatus('idle');
        });
    };

    recorderRef.current = recorder;
    setStatus('recording');
    recorder.start(400);
    timerRef.current = window.setInterval(() => {
      setElapsedSec((prev) => {
        const next = prev + 1;
        if (next >= MAX_RECORDING_SECONDS && recorderRef.current?.state === 'recording') {
          recorderRef.current.stop();
        }
        return next;
      });
    }, 1000);

    previewTimerRef.current = window.setInterval(() => {
      if (
        canceledRef.current ||
        hasLiveBrowserPreviewRef.current ||
        previewInFlightRef.current ||
        recorderRef.current?.state !== 'recording' ||
        chunksRef.current.length <= lastPreviewChunkCountRef.current
      ) {
        return;
      }
      const snapshotChunks = [...chunksRef.current];
      const snapshotBlob = new Blob(snapshotChunks, {
        type: recorder.mimeType || mimeType || 'audio/webm',
      });
      if (snapshotBlob.size < 128) return;

      const chunkCount = snapshotChunks.length;
      previewInFlightRef.current = true;
      const controller = new AbortController();
      previewAbortRef.current = controller;

      void civicApi
        .transcribeAudio(snapshotBlob, autoDetectLanguage ? undefined : language, controller.signal)
        .then((result) => {
          if (
            canceledRef.current ||
            hasLiveBrowserPreviewRef.current ||
            recorderRef.current?.state !== 'recording'
          ) {
            return;
          }
          const liveText = result.transcript.trim();
          if (liveText) {
            lastPreviewChunkCountRef.current = chunkCount;
            lastPreviewTranscriptRef.current = liveText;
            setInterimTranscript(liveText);
          }
        })
        .catch(() => {
          // Ignore transient live-preview failures; final stop will transcribe the complete audio.
        })
        .finally(() => {
          previewInFlightRef.current = false;
          if (previewAbortRef.current === controller) {
            previewAbortRef.current = null;
          }
        });
    }, LIVE_PREVIEW_INTERVAL_MS);
  }, [autoDetectLanguage, hasBrowserStt, language, startBrowserRecognition]);

  const toggle = useCallback(() => {
    if (status === 'transcribing') return;
    if (status === 'recording') {
      clearTimer();
      if (recorderRef.current && recorderRef.current.state !== 'inactive') {
        recorderRef.current.stop();
      } else if (recognitionRef.current) {
        try {
          recognitionRef.current.stop();
        } catch {
          cancel();
        }
      }
      return;
    }

    if ((aiConfigured === false || forceBrowserStt || !canRecord) && hasBrowserStt) {
      startBrowserRecognition();
      return;
    }
    void startRecorder();
  }, [aiConfigured, canRecord, cancel, forceBrowserStt, hasBrowserStt, startBrowserRecognition, startRecorder, status]);

  return {
    supported,
    status,
    elapsedSec,
    audioLevel,
    interimTranscript,
    error,
    clearError: useCallback(() => setError(''), []),
    toggle,
    cancel,
  };
}

export interface UseVoiceSpeakerOptions {
  aiConfigured: boolean | null;
  messages: {
    ttsUnavailable: string;
    sinhalaVoiceMissing: string;
    playbackFailed: string;
  };
}

export function useVoiceSpeaker({ aiConfigured, messages }: UseVoiceSpeakerOptions) {
  const [activeMessageId, setActiveMessageId] = useState<string | null>(null);
  const [state, setState] = useState<VoiceSpeakerState>('idle');
  const [error, setError] = useState('');

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const cacheRef = useRef<Map<string, string>>(new Map());
  const playbackSeqRef = useRef(0);
  const messagesRef = useRef(messages);
  messagesRef.current = messages;

  const stop = useCallback(() => {
    playbackSeqRef.current += 1;
    abortRef.current?.abort();
    abortRef.current = null;
    if (audioRef.current) {
      audioRef.current.onended = null;
      audioRef.current.onerror = null;
      audioRef.current.pause();
      audioRef.current.src = '';
      audioRef.current = null;
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    setActiveMessageId(null);
    setState('idle');
  }, []);

  useEffect(() => {
    return () => {
      stop();
      for (const url of cacheRef.current.values()) {
        URL.revokeObjectURL(url);
      }
      cacheRef.current.clear();
    };
  }, [stop]);

  const playBlobUrl = useCallback((url: string, seq: number) => {
    const audio = new Audio(url);
    audioRef.current = audio;
    audio.onended = () => {
      if (playbackSeqRef.current !== seq) return;
      audioRef.current = null;
      setActiveMessageId(null);
      setState('idle');
    };
    audio.onerror = () => {
      if (playbackSeqRef.current !== seq) return;
      audioRef.current = null;
      setActiveMessageId(null);
      setState('idle');
      setError(messagesRef.current.playbackFailed);
    };
    setState('playing');
    void audio.play().catch(() => {
      if (playbackSeqRef.current !== seq) return;
      audioRef.current = null;
      setActiveMessageId(null);
      setState('idle');
      setError(messagesRef.current.playbackFailed);
    });
  }, []);

  const speakWithBrowser = useCallback(
    async (text: string, language: SupportedLanguage, seq: number): Promise<boolean> => {
      if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
        return false;
      }
      const voices = await loadSpeechVoices();
      if (playbackSeqRef.current !== seq) return true;

      const voice = findMatchingSpeechVoice(voices, language);
      if (language !== 'en' && !voice) {
        return false;
      }

      const utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = SYNTHESIS_LANG[language];
      if (voice) utterance.voice = voice;
      utterance.onend = () => {
        if (playbackSeqRef.current !== seq) return;
        setActiveMessageId(null);
        setState('idle');
      };
      utterance.onerror = (event) => {
        if (playbackSeqRef.current !== seq) return;
        setActiveMessageId(null);
        setState('idle');
        if (event.error !== 'canceled' && event.error !== 'interrupted') {
          setError(messagesRef.current.playbackFailed);
        }
      };

      setState('playing');
      window.speechSynthesis.cancel();
      window.speechSynthesis.speak(utterance);
      return true;
    },
    []
  );

  const toggleSpeak = useCallback(
    async (messageId: string, rawText: string, language: SupportedLanguage) => {
      if (activeMessageId === messageId && state !== 'idle') {
        stop();
        return;
      }

      const text = rawText.trim().slice(0, MAX_SPEAK_CHARS);
      if (!text) return;

      stop();
      setError('');
      const seq = playbackSeqRef.current;
      setActiveMessageId(messageId);

      const cacheKey = `${language}:${text}`;
      const cachedUrl = cacheRef.current.get(cacheKey);
      if (cachedUrl) {
        playBlobUrl(cachedUrl, seq);
        return;
      }

      if (aiConfigured !== false) {
        setState('loading');
        const controller = new AbortController();
        abortRef.current = controller;
        try {
          const blob = await civicApi.speakText(text, language, controller.signal);
          if (playbackSeqRef.current !== seq) return;
          abortRef.current = null;
          const url = URL.createObjectURL(blob);
          if (cacheRef.current.size >= MAX_AUDIO_CACHE_ENTRIES) {
            const oldestKey = cacheRef.current.keys().next().value;
            if (oldestKey !== undefined) {
              const oldUrl = cacheRef.current.get(oldestKey);
              if (oldUrl) URL.revokeObjectURL(oldUrl);
              cacheRef.current.delete(oldestKey);
            }
          }
          cacheRef.current.set(cacheKey, url);
          playBlobUrl(url, seq);
          return;
        } catch (cause) {
          abortRef.current = null;
          if (playbackSeqRef.current !== seq) return;
          if (cause instanceof Error && cause.name === 'AbortError') return;

          const canFallback =
            cause instanceof CivicApiError &&
            (cause.code === 'AI_NOT_CONFIGURED' ||
              cause.code === 'AI_MODEL_UNAVAILABLE' ||
              cause.code === 'AI_RATE_LIMIT' ||
              cause.code === 'AI_UNAVAILABLE');
          if (canFallback) {
            const spoke = await speakWithBrowser(text, language, seq);
            if (playbackSeqRef.current !== seq) return;
            if (spoke) return;
            setActiveMessageId(null);
            setState('idle');
            setError(
              language === 'si'
                ? messagesRef.current.sinhalaVoiceMissing
                : cause.message || messagesRef.current.ttsUnavailable
            );
            return;
          }

          setActiveMessageId(null);
          setState('idle');
          setError(cause instanceof Error ? cause.message : messagesRef.current.playbackFailed);
          return;
        }
      }

      setState('loading');
      const spoke = await speakWithBrowser(text, language, seq);
      if (playbackSeqRef.current !== seq) return;
      if (!spoke) {
        setActiveMessageId(null);
        setState('idle');
        setError(
          language === 'si'
            ? messagesRef.current.sinhalaVoiceMissing
            : messagesRef.current.ttsUnavailable
        );
      }
    },
    [activeMessageId, aiConfigured, playBlobUrl, speakWithBrowser, state, stop]
  );

  return {
    activeMessageId,
    state,
    error,
    clearError: useCallback(() => setError(''), []),
    toggleSpeak,
    stop,
  };
}
