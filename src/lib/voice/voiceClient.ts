import { useCallback, useEffect, useRef, useState } from 'react';
import { CivicApiError, civicApi } from '@/src/lib/api/civicApi';
import { splitLiveSpokenText } from '@/src/lib/voice/liveSentenceSplit';
import { LIVE_SPEECH_RATE, timeStretchMonoPcm } from '@/src/lib/voice/timeStretchAudio';
import type { LiveBundledAudio, SupportedLanguage } from '@/src/types';

export type VoiceInputStatus = 'idle' | 'recording' | 'transcribing';
export type VoiceSpeakerState = 'idle' | 'loading' | 'playing';

const MAX_RECORDING_SECONDS = 45;
const LIVE_PREVIEW_INTERVAL_MS = 1200;
const MAX_SPEAK_CHARS = 2000;
const MAX_AUDIO_CACHE_ENTRIES = 20;

function base64ToBlob(base64: string, mimeType: string): Blob {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new Blob([bytes], { type: mimeType || 'audio/wav' });
}

function countWords(text: string): number {
  return Math.max(1, text.trim().split(/\s+/).filter(Boolean).length);
}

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

  const persistentAudioRef = useRef<HTMLAudioElement | null>(null);
  const playbackCtxRef = useRef<AudioContext | null>(null);
  const activeBufferSourceRef = useRef<AudioBufferSourceNode | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const cacheRef = useRef<Map<string, { url: string; blob: Blob }>>(new Map());
  const pinnedKeysRef = useRef<Set<string>>(new Set());
  const preloadInFlightRef = useRef<Map<string, Promise<{ url: string; blob: Blob } | null>>>(new Map());
  const preloadAbortRef = useRef<Set<AbortController>>(new Set());
  const playbackSeqRef = useRef(0);
  const messagesRef = useRef(messages);
  messagesRef.current = messages;

  const getOrCreatePlaybackContext = useCallback((): AudioContext | null => {
    if (typeof window === 'undefined') return null;
    if (playbackCtxRef.current && playbackCtxRef.current.state !== 'closed') {
      return playbackCtxRef.current;
    }
    const AudioCtx =
      window.AudioContext ??
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;
    try {
      const ctx = new AudioCtx();
      playbackCtxRef.current = ctx;
      return ctx;
    } catch {
      return null;
    }
  }, []);

  /**
   * Unlocks Web Audio + persistent HTMLAudioElement + SpeechSynthesis synchronously inside a user tap
   * so mobile browsers play both the immediate intro and all future async replies out loud without blocking.
   */
  const unlockAudio = useCallback(() => {
    if (typeof window === 'undefined') return;

    const ctx = getOrCreatePlaybackContext();
    if (ctx) {
      if (ctx.state === 'suspended') {
        void ctx.resume().catch(() => undefined);
      }
      try {
        const silent = ctx.createBuffer(1, 1, 22050);
        const src = ctx.createBufferSource();
        src.buffer = silent;
        src.connect(ctx.destination);
        src.start(0);
      } catch {
        // Ignore silent unlock buffer errors
      }
    }

    if (!persistentAudioRef.current && typeof Audio !== 'undefined') {
      const el = new Audio();
      el.preload = 'auto';
      el.volume = 1;
      persistentAudioRef.current = el;
    }

    if ('speechSynthesis' in window) {
      void loadSpeechVoices();
    }
  }, [getOrCreatePlaybackContext]);

  const stop = useCallback(() => {
    playbackSeqRef.current += 1;
    abortRef.current?.abort();
    abortRef.current = null;
    if (activeBufferSourceRef.current) {
      const src = activeBufferSourceRef.current;
      activeBufferSourceRef.current = null;
      src.onended = null;
      try {
        src.stop();
      } catch {
        // Ignore already-stopped source
      }
      try {
        src.disconnect();
      } catch {
        // Ignore disconnect errors
      }
    }
    if (persistentAudioRef.current) {
      persistentAudioRef.current.onended = null;
      persistentAudioRef.current.onerror = null;
      persistentAudioRef.current.pause();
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
      for (const ctrl of preloadAbortRef.current) {
        ctrl.abort();
      }
      preloadAbortRef.current.clear();
      preloadInFlightRef.current.clear();
      for (const entry of cacheRef.current.values()) {
        URL.revokeObjectURL(entry.url);
      }
      cacheRef.current.clear();
      pinnedKeysRef.current.clear();
      if (playbackCtxRef.current && playbackCtxRef.current.state !== 'closed') {
        void playbackCtxRef.current.close().catch(() => undefined);
        playbackCtxRef.current = null;
      }
    };
  }, [stop]);

  const storeCachedAudio = useCallback(
    (cacheKey: string, entry: { url: string; blob: Blob }, pinned = false) => {
      if (pinned) {
        pinnedKeysRef.current.add(cacheKey);
      }
      if (!cacheRef.current.has(cacheKey) && cacheRef.current.size >= MAX_AUDIO_CACHE_ENTRIES) {
        for (const existingKey of cacheRef.current.keys()) {
          if (!pinnedKeysRef.current.has(existingKey)) {
            const oldEntry = cacheRef.current.get(existingKey);
            if (oldEntry) URL.revokeObjectURL(oldEntry.url);
            cacheRef.current.delete(existingKey);
            break;
          }
        }
      }
      cacheRef.current.set(cacheKey, entry);
    },
    []
  );

  /** Quietly preloads and pins a spoken phrase in the background without blocking UI startup. */
  const preloadSpeak = useCallback(
    (rawText: string, language: SupportedLanguage, voice: 'Kore' | 'Puck' = 'Kore') => {
      const text = rawText.trim().slice(0, MAX_SPEAK_CHARS);
      if (!text) return;

      const cacheKey = `${voice}:${language}:${text}`;
      if (cacheRef.current.has(cacheKey) || preloadInFlightRef.current.has(cacheKey)) {
        pinnedKeysRef.current.add(cacheKey);
        return;
      }

      if (aiConfigured === false) {
        if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
          void loadSpeechVoices();
        }
        return;
      }
      if (aiConfigured === null) {
        return;
      }

      const controller = new AbortController();
      preloadAbortRef.current.add(controller);

      const promise = civicApi
        .speakText(text, language, controller.signal, voice)
        .then((blob) => {
          if (controller.signal.aborted) return null;
          const entry = { url: URL.createObjectURL(blob), blob };
          storeCachedAudio(cacheKey, entry, true);
          return entry;
        })
        .catch(() => {
          if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
            void loadSpeechVoices();
          }
          return null;
        })
        .finally(() => {
          preloadAbortRef.current.delete(controller);
          preloadInFlightRef.current.delete(cacheKey);
        });

      preloadInFlightRef.current.set(cacheKey, promise);
    },
    [aiConfigured, storeCachedAudio]
  );

  const playHtmlSegmentFallback = useCallback(
    (
      url: string,
      seq: number,
      options?: { finishOnEnd?: boolean; rate?: number; onStart?: (durationMs: number) => void }
    ): Promise<boolean> => {
      const finishOnEnd = options?.finishOnEnd ?? true;
      const rate = options?.rate ?? 1;
      return new Promise<boolean>((resolve) => {
        if (typeof Audio === 'undefined') {
          resolve(false);
          return;
        }
        const audio = persistentAudioRef.current ?? new Audio();
        persistentAudioRef.current = audio;
        audio.volume = 1;
        audio.src = url;
        (audio as HTMLAudioElement & { preservesPitch?: boolean }).preservesPitch = true;
        audio.playbackRate = rate;
        audio.onended = () => {
          if (playbackSeqRef.current === seq && finishOnEnd) {
            setActiveMessageId(null);
            setState('idle');
          }
          resolve(true);
        };
        audio.onerror = () => {
          if (playbackSeqRef.current === seq && finishOnEnd) {
            setActiveMessageId(null);
            setState('idle');
            setError(messagesRef.current.playbackFailed);
          }
          resolve(false);
        };
        setState('playing');
        audio
          .play()
          .then(() => {
            const durMs =
              Number.isFinite(audio.duration) && audio.duration > 0
                ? Math.round((audio.duration / rate) * 1000)
                : Math.round(1800 / rate);
            options?.onStart?.(durMs);
          })
          .catch(() => resolve(false));
      });
    },
    []
  );

  /**
   * Plays synthesized audio loudly through Web Audio (1.75x Gain + DynamicsCompressor)
   * with optional WSOLA pitch-preserving speed-up (`rate`), firing `onStart(durationMs)`
   * at the exact millisecond playback begins and resolving when finished.
   */
  const playAudioSegment = useCallback(
    async (
      entry: { url: string; blob: Blob },
      seq: number,
      options?: { finishOnEnd?: boolean; rate?: number; onStart?: (durationMs: number) => void }
    ): Promise<boolean> => {
      const finishOnEnd = options?.finishOnEnd ?? true;
      const rate = options?.rate ?? 1;
      const ctx = getOrCreatePlaybackContext();
      if (ctx) {
        try {
          if (ctx.state === 'suspended') {
            await ctx.resume();
          }
          if (playbackSeqRef.current !== seq) return true;
          if (ctx.state === 'running') {
            const rawBuf = await entry.blob.arrayBuffer();
            if (playbackSeqRef.current !== seq) return true;
            const decoded = await ctx.decodeAudioData(rawBuf.slice(0));
            if (playbackSeqRef.current !== seq) return true;

            let playBuffer = decoded;
            if (rate > 1.02) {
              const ch0 = decoded.getChannelData(0);
              const stretched = timeStretchMonoPcm(ch0, decoded.sampleRate, rate);
              const nextBuf = ctx.createBuffer(1, stretched.length, decoded.sampleRate);
              nextBuf.copyToChannel(new Float32Array(stretched), 0);
              playBuffer = nextBuf;
            }

            const durationMs = Math.max(220, Math.round(playBuffer.duration * 1000));

            return await new Promise<boolean>((resolve) => {
              if (playbackSeqRef.current !== seq) {
                resolve(true);
                return;
              }
              const source = ctx.createBufferSource();
              source.buffer = playBuffer;

              const gain = ctx.createGain();
              gain.gain.value = 1.75;

              const compressor = ctx.createDynamicsCompressor();
              compressor.threshold.value = -14;
              compressor.knee.value = 18;
              compressor.ratio.value = 4;
              compressor.attack.value = 0.003;
              compressor.release.value = 0.15;

              source.connect(gain);
              gain.connect(compressor);
              compressor.connect(ctx.destination);

              activeBufferSourceRef.current = source;
              source.onended = () => {
                if (activeBufferSourceRef.current === source) {
                  activeBufferSourceRef.current = null;
                }
                try {
                  source.disconnect();
                  gain.disconnect();
                  compressor.disconnect();
                } catch {
                  // Ignore disconnect cleanup
                }
                if (playbackSeqRef.current === seq && finishOnEnd) {
                  setActiveMessageId(null);
                  setState('idle');
                }
                resolve(true);
              };

              setState('playing');
              source.start(0);
              options?.onStart?.(durationMs);
            });
          }
        } catch {
          // Fall through to persistent HTMLAudioElement below
        }
      }

      if (playbackSeqRef.current !== seq) return true;
      return await playHtmlSegmentFallback(entry.url, seq, options);
    },
    [getOrCreatePlaybackContext, playHtmlSegmentFallback]
  );

  const fetchOrCachedAudioEntry = useCallback(
    async (
      rawSegment: string,
      language: SupportedLanguage,
      voice: 'Kore' | 'Puck',
      signal: AbortSignal
    ): Promise<{ url: string; blob: Blob } | null> => {
      const seg = rawSegment.trim().slice(0, MAX_SPEAK_CHARS);
      if (!seg) return null;
      const key = `${voice}:${language}:${seg}`;
      const hit = cacheRef.current.get(key);
      if (hit) return hit;

      const inflight = preloadInFlightRef.current.get(key);
      if (inflight) {
        const ready = await inflight;
        if (ready) return ready;
      }

      if (aiConfigured === false) return null;
      const blob = await civicApi.speakText(seg, language, signal, voice);
      const entry = { url: URL.createObjectURL(blob), blob };
      storeCachedAudio(key, entry, false);
      return entry;
    },
    [aiConfigured, storeCachedAudio]
  );

  const speakWithBrowser = useCallback(
    async (
      text: string,
      language: SupportedLanguage,
      seq: number,
      onStart?: (durationMs: number) => void,
      rate = 1
    ): Promise<boolean> => {
      if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
        return false;
      }
      const voices = await loadSpeechVoices();
      if (playbackSeqRef.current !== seq) return true;

      const voice = findMatchingSpeechVoice(voices, language);
      const isAndroid = typeof navigator !== 'undefined' && /android/i.test(navigator.userAgent);
      if (language !== 'en' && !voice && !isAndroid) {
        return false;
      }

      const estimatedMs = Math.max(450, Math.round((countWords(text) * 185) / rate));
      return await new Promise<boolean>((resolve) => {
        if (playbackSeqRef.current !== seq) {
          resolve(true);
          return;
        }
        let started = false;
        const notifyStart = () => {
          if (!started) {
            started = true;
            onStart?.(estimatedMs);
          }
        };

        const utterance = new SpeechSynthesisUtterance(text);
        utterance.lang = SYNTHESIS_LANG[language];
        utterance.volume = 1;
        utterance.rate = rate;
        if (voice) utterance.voice = voice;
        utterance.onstart = notifyStart;
        utterance.onend = () => {
          if (playbackSeqRef.current === seq) {
            setActiveMessageId(null);
            setState('idle');
          }
          resolve(true);
        };
        utterance.onerror = (event) => {
          if (playbackSeqRef.current === seq) {
            setActiveMessageId(null);
            setState('idle');
            if (event.error !== 'canceled' && event.error !== 'interrupted') {
              setError(messagesRef.current.playbackFailed);
            }
          }
          resolve(event.error === 'canceled' || event.error === 'interrupted');
        };

        setState('playing');
        window.speechSynthesis.cancel();
        window.speechSynthesis.speak(utterance);
        // Android SpeechSynthesis sometimes omits `onstart`; trigger sync within 60ms
        window.setTimeout(notifyStart, 60);
      });
    },
    []
  );

  const speakNow = useCallback(
    async (
      messageId: string,
      rawText: string,
      language: SupportedLanguage,
      voice?: 'Kore' | 'Puck',
      onAudioStart?: (durationMs: number) => void,
      rate = 1
    ) => {
      const text = rawText.trim().slice(0, MAX_SPEAK_CHARS);
      if (!text) return;

      stop();
      setError('');
      const seq = playbackSeqRef.current;
      setActiveMessageId(messageId);
      const chosenVoice = voice ?? 'Kore';

      let startNotified = false;
      const fireStart = (durationMs: number) => {
        if (!startNotified) {
          startNotified = true;
          onAudioStart?.(durationMs);
        }
      };

      const cacheKey = `${chosenVoice}:${language}:${text}`;
      const cachedEntry = cacheRef.current.get(cacheKey);
      if (cachedEntry) {
        const played = await playAudioSegment(cachedEntry, seq, {
          finishOnEnd: true,
          rate,
          onStart: fireStart,
        });
        if (playbackSeqRef.current !== seq) return;
        if (played) return;
        const spokeFallback = await speakWithBrowser(text, language, seq, fireStart, rate);
        if (!spokeFallback && playbackSeqRef.current === seq) {
          fireStart(countWords(text) * 45);
          setActiveMessageId(null);
          setState('idle');
          setError(messagesRef.current.playbackFailed);
        }
        return;
      }

      if (aiConfigured !== false) {
        setState('loading');
        const controller = new AbortController();
        abortRef.current = controller;
        try {
          const entry = await fetchOrCachedAudioEntry(text, language, chosenVoice, controller.signal);
          if (playbackSeqRef.current !== seq) return;
          abortRef.current = null;
          if (entry) {
            const played = await playAudioSegment(entry, seq, {
              finishOnEnd: true,
              rate,
              onStart: fireStart,
            });
            if (playbackSeqRef.current !== seq) return;
            if (played) return;
          }
        } catch (cause) {
          abortRef.current = null;
          if (playbackSeqRef.current !== seq) return;
          if (cause instanceof Error && cause.name === 'AbortError') return;
        }
      }

      setState('loading');
      const spoke = await speakWithBrowser(text, language, seq, fireStart, rate);
      if (playbackSeqRef.current !== seq) return;
      if (!spoke) {
        fireStart(countWords(text) * 45);
        setActiveMessageId(null);
        setState('idle');
        setError(
          language === 'si'
            ? messagesRef.current.sinhalaVoiceMissing
            : messagesRef.current.ttsUnavailable
        );
      }
    },
    [aiConfigured, fetchOrCachedAudioEntry, playAudioSegment, speakWithBrowser, stop]
  );

  /**
   * Speaks a Live mode turn with zero audio-to-text delay:
   * 1. Plays bundled first-sentence audio immediately (while fetching sentence 2 in parallel in the background),
   *    or splits unbundled text into [firstSentence, remainingSentence] in parallel.
   * 2. Fires `onAudioStart(estimatedTotalDurationMs)` at the exact millisecond audio begins playing so
   *    the word-by-word text typing animation starts and finishes in lockstep with the spoken voice.
   */
  const speakLiveTurn = useCallback(
    async (options: {
      messageId: string;
      fullSpokenText: string;
      language: SupportedLanguage;
      voice?: 'Kore' | 'Puck';
      bundledAudio?: LiveBundledAudio;
      onAudioStart?: (estimatedTotalDurationMs: number) => void;
    }) => {
      const fullText = options.fullSpokenText.trim().slice(0, MAX_SPEAK_CHARS);
      if (!fullText) {
        options.onAudioStart?.(300);
        return;
      }

      const chosenVoice = options.voice ?? 'Kore';
      const totalWords = countWords(fullText);

      // Fast path 1: Whole phrase is already preloaded in cache (e.g., opening intro & closing goodbye!)
      const fullCacheKey = `${chosenVoice}:${options.language}:${fullText}`;
      if (cacheRef.current.has(fullCacheKey) || preloadInFlightRef.current.has(fullCacheKey)) {
        await speakNow(
          options.messageId,
          fullText,
          options.language,
          chosenVoice,
          options.onAudioStart,
          LIVE_SPEECH_RATE
        );
        return;
      }

      stop();
      setError('');
      const seq = playbackSeqRef.current;
      setActiveMessageId(options.messageId);
      setState('loading');

      let startNotified = false;
      const fireStart = (durationMs: number) => {
        if (!startNotified) {
          startNotified = true;
          options.onAudioStart?.(durationMs);
        }
      };

      const controller = new AbortController();
      abortRef.current = controller;

      // Fast path 2: Server already bundled first-sentence WAV inside /api/chat!
      if (options.bundledAudio?.audioBase64) {
        const { audioBase64, mimeType, firstChunkText, remainingText } = options.bundledAudio;
        const cleanRemaining = remainingText?.trim();

        // Start fetching Sentence 2 in parallel immediately while Sentence 1 plays!
        const secondPromise =
          cleanRemaining && aiConfigured !== false
            ? fetchOrCachedAudioEntry(
                cleanRemaining,
                options.language,
                chosenVoice,
                controller.signal
              ).catch(() => null)
            : null;

        const firstBlob = base64ToBlob(audioBase64, mimeType);
        const firstEntry = { url: URL.createObjectURL(firstBlob), blob: firstBlob };
        storeCachedAudio(`${chosenVoice}:${options.language}:${firstChunkText}`, firstEntry, false);

        const firstWords = countWords(firstChunkText);
        const playedFirst = await playAudioSegment(firstEntry, seq, {
          finishOnEnd: !secondPromise,
          rate: LIVE_SPEECH_RATE,
          onStart: (firstDurMs) => {
            const estTotal = Math.round(firstDurMs * (totalWords / firstWords));
            fireStart(estTotal);
          },
        });

        if (playbackSeqRef.current !== seq) return;

        if (!playedFirst) {
          abortRef.current = null;
          const spokeBrowser = await speakWithBrowser(
            fullText,
            options.language,
            seq,
            fireStart,
            LIVE_SPEECH_RATE
          );
          if (!spokeBrowser && playbackSeqRef.current === seq) {
            fireStart(totalWords * 45);
            setActiveMessageId(null);
            setState('idle');
          }
          return;
        }

        if (secondPromise && cleanRemaining) {
          const secondEntry = await secondPromise;
          if (playbackSeqRef.current !== seq) return;
          abortRef.current = null;
          if (secondEntry) {
            const playedSecond = await playAudioSegment(secondEntry, seq, {
              finishOnEnd: true,
              rate: LIVE_SPEECH_RATE,
            });
            if (playedSecond || playbackSeqRef.current !== seq) return;
          }
          await speakWithBrowser(cleanRemaining, options.language, seq, undefined, LIVE_SPEECH_RATE);
        } else {
          abortRef.current = null;
        }
        return;
      }

      // Fast path 3: Split on client into [firstChunk, remainingChunk] and fetch in parallel
      if (aiConfigured !== false) {
        const { firstChunk, remainingChunk } = splitLiveSpokenText(fullText);
        const firstPromise = fetchOrCachedAudioEntry(
          firstChunk,
          options.language,
          chosenVoice,
          controller.signal
        ).catch(() => null);
        const secondPromise = remainingChunk
          ? fetchOrCachedAudioEntry(
              remainingChunk,
              options.language,
              chosenVoice,
              controller.signal
            ).catch(() => null)
          : null;

        const firstEntry = await firstPromise;
        if (playbackSeqRef.current !== seq) return;

        if (firstEntry) {
          const firstWords = countWords(firstChunk);
          const playedFirst = await playAudioSegment(firstEntry, seq, {
            finishOnEnd: !secondPromise,
            rate: LIVE_SPEECH_RATE,
            onStart: (firstDurMs) => {
              const estTotal = Math.round(firstDurMs * (totalWords / firstWords));
              fireStart(estTotal);
            },
          });
          if (playbackSeqRef.current !== seq) return;
          if (playedFirst) {
            if (secondPromise && remainingChunk) {
              const secondEntry = await secondPromise;
              if (playbackSeqRef.current !== seq) return;
              abortRef.current = null;
              if (secondEntry) {
                const playedSecond = await playAudioSegment(secondEntry, seq, {
                  finishOnEnd: true,
                  rate: LIVE_SPEECH_RATE,
                });
                if (playedSecond || playbackSeqRef.current !== seq) return;
              }
              await speakWithBrowser(remainingChunk, options.language, seq, undefined, LIVE_SPEECH_RATE);
            } else {
              abortRef.current = null;
            }
            return;
          }
        }
      }

      abortRef.current = null;
      const spoke = await speakWithBrowser(fullText, options.language, seq, fireStart, LIVE_SPEECH_RATE);
      if (playbackSeqRef.current !== seq) return;
      if (!spoke) {
        fireStart(totalWords * 45);
        setActiveMessageId(null);
        setState('idle');
      }
    },
    [
      aiConfigured,
      fetchOrCachedAudioEntry,
      playAudioSegment,
      speakNow,
      speakWithBrowser,
      stop,
      storeCachedAudio,
    ]
  );

  const toggleSpeak = useCallback(
    async (
      messageId: string,
      rawText: string,
      language: SupportedLanguage,
      voice?: 'Kore' | 'Puck'
    ) => {
      if (activeMessageId === messageId && state !== 'idle') {
        stop();
        return;
      }
      unlockAudio();
      await speakNow(messageId, rawText, language, voice);
    },
    [activeMessageId, speakNow, state, stop, unlockAudio]
  );

  return {
    activeMessageId,
    state,
    error,
    clearError: useCallback(() => setError(''), []),
    unlockAudio,
    preloadSpeak,
    speakNow,
    speakLiveTurn,
    toggleSpeak,
    stop,
  };
}
