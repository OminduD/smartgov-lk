"use client";

import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import React, { useCallback, useEffect, useId, useMemo, useRef, useState } from "react";
import {
  AlertCircle,
  Captions,
  CaptionsOff,
  Loader2,
  MessageSquare,
  Mic,
  MicOff,
  Send,
  X,
} from "lucide-react";
import { AiOrb, type AiOrbState } from "@/src/components/ui/ai-orb";
import { CivicApiError, civicApi } from "@/src/lib/api/civicApi";
import { tokenizeStreamingWords } from "@/src/lib/markdown/parseMarkdown";
import {
  type DetectedObjectBox,
  type FrameSignature,
  type LiveFrameStatus,
  LiveScanGate,
  captureVideoFrameBlob,
  sampleVideoSignature,
} from "@/src/lib/media/liveFrameScanner";
import { cn } from "@/src/lib/utils";
import type {
  ChatImageAttachment,
  LiveBundledAudio,
  SupportedLanguage,
} from "@/src/types";

export interface LiveDocumentScanLabels {
  title: string;
  close: string;
  personaIntro: string;
  personaGoodbye: string;
  hideText: string;
  showText: string;
  muteMic: string;
  unmuteMic: string;
  sendVoiceNow: string;
  toggleTextChat: string;
  textPlaceholder: string;
  sendTextMessage: string;
  scanningDoc: string;
  transcribing: string;
  thinking: string;
  unsupported: string;
  cameraDenied: string;
  micDeniedNotice: string;
  scanFailed: string;
}

export interface LiveTurnResult {
  replyText: string;
  spokenText: string;
  language: SupportedLanguage;
  messageId: string;
  liveAudio?: LiveBundledAudio;
}

interface LiveChatBubble {
  id: string;
  role: "user" | "assistant";
  text: string;
  animate?: boolean;
  durationMs?: number;
}

interface LiveDocumentScanModalProps {
  open: boolean;
  onClose: () => void;
  language: SupportedLanguage;
  autoDetectLanguage: boolean;
  voiceAiConfigured: boolean | null;
  isSpeakingReply: boolean;
  initialIntro: { id: string; text: string; durationMs?: number } | null;
  onUnlockAudio: () => void;
  onStopSpeakingReply: () => void;
  onSpeakReply: (params: {
    messageId: string;
    spokenText: string;
    replyLanguage: SupportedLanguage;
    bundledAudio?: LiveBundledAudio;
    onAudioStart?: (durationMs: number) => void;
  }) => void;
  onDocumentScanned: (attachment: ChatImageAttachment) => void;
  onAskLiveQuestion: (
    transcript: string,
    attachment?: ChatImageAttachment
  ) => Promise<LiveTurnResult | null>;
  labels: LiveDocumentScanLabels;
}

interface SpeechRecAlt {
  transcript: string;
}
interface SpeechRecResult {
  isFinal: boolean;
  length: number;
  [index: number]: SpeechRecAlt;
}
interface SpeechRecEvent {
  resultIndex: number;
  results: {
    length: number;
    [index: number]: SpeechRecResult;
  };
}
interface BrowserSpeechRec {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((event: SpeechRecEvent) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
  start(): void;
  stop(): void;
  abort(): void;
}
type BrowserSpeechRecCtor = new () => BrowserSpeechRec;

const RECOGNITION_LANG: Record<SupportedLanguage, string> = {
  en: "en-LK",
  si: "si-LK",
  ta: "ta-LK",
};

const FRAME_SAMPLE_INTERVAL_MS = 340;
const VAD_POLL_INTERVAL_MS = 50;
const SPEECH_START_HOLD_MS = 120;
const SPEECH_END_SILENCE_MS = 620;
const SPEECH_END_AFTER_FINAL_STT_MS = 340;
const STT_WORD_IDLE_SUBMIT_MS = 740;
const POST_TTS_ECHO_GUARD_MS = 320;
const MIN_UTTERANCE_MS = 320;
const MAX_UTTERANCE_MS = 18_000;
const TYPING_WORD_INTERVAL_MS = 34;

const TEXT_SHADOW_CLASS =
  "[text-shadow:0_1px_3px_rgba(0,0,0,0.95),0_3px_14px_rgba(0,0,0,0.85)]";

function getSpeechRecCtor(): BrowserSpeechRecCtor | undefined {
  if (typeof window === "undefined") return undefined;
  const win = window as unknown as {
    SpeechRecognition?: BrowserSpeechRecCtor;
    webkitSpeechRecognition?: BrowserSpeechRecCtor;
  };
  return win.SpeechRecognition ?? win.webkitSpeechRecognition;
}

function pickAudioMimeType(): string | undefined {
  if (typeof MediaRecorder === "undefined" || typeof MediaRecorder.isTypeSupported !== "function") {
    return undefined;
  }
  const candidates = [
    "audio/webm;codecs=opus",
    "audio/webm",
    "audio/ogg;codecs=opus",
    "audio/mp4",
  ];
  return candidates.find((type) => MediaRecorder.isTypeSupported(type));
}

/** Left-aligned CivicAI reply pill where ONLY the message text itself has a compact pill background. */
function LiveTypingReplyPill({
  text,
  animate,
  durationMs,
  language,
  onProgress,
  onTypingChange,
}: {
  text: string;
  animate: boolean;
  durationMs?: number;
  language: SupportedLanguage;
  onProgress?: () => void;
  onTypingChange?: (typing: boolean) => void;
}) {
  const words = useMemo(() => tokenizeStreamingWords(text), [text]);
  const reducedMotion = useReducedMotion() ?? false;
  const shouldAnimate = animate && !reducedMotion && words.length > 0;
  const [count, setCount] = useState<number>(() => (shouldAnimate ? 0 : words.length));

  // Pace word-by-word typing interval across the real spoken audio duration (~92% of clip length)
  const wordIntervalMs = useMemo(() => {
    if (!durationMs || words.length === 0) return TYPING_WORD_INTERVAL_MS;
    return Math.max(20, Math.min(145, Math.round((durationMs * 0.92) / words.length)));
  }, [durationMs, words.length]);

  const onProgressRef = useRef(onProgress);
  onProgressRef.current = onProgress;
  const onTypingChangeRef = useRef(onTypingChange);
  onTypingChangeRef.current = onTypingChange;

  useEffect(() => {
    if (!shouldAnimate) {
      setCount(words.length);
      onTypingChangeRef.current?.(false);
      return;
    }

    setCount(1);
    onTypingChangeRef.current?.(true);

    const timer = window.setInterval(() => {
      setCount((prev) => {
        const next = Math.min(words.length, prev + 1);
        if (next >= words.length) {
          window.clearInterval(timer);
          window.setTimeout(() => onTypingChangeRef.current?.(false), 0);
        }
        return next;
      });
    }, wordIntervalMs);

    return () => {
      window.clearInterval(timer);
      onTypingChangeRef.current?.(false);
    };
  }, [shouldAnimate, wordIntervalMs, words.length]);

  useEffect(() => {
    if (shouldAnimate && count > 0) {
      onProgressRef.current?.();
    }
  }, [count, shouldAnimate]);

  const isTyping = shouldAnimate && count < words.length;

  return (
    <motion.div
      initial={reducedMotion ? false : { opacity: 0, y: 8, scale: 0.96 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ duration: 0.2 }}
      lang={language}
      className="w-fit max-w-[84%] self-start rounded-2xl rounded-bl-xs bg-sand/94 px-3.5 py-2 text-xs leading-relaxed text-neutral-900 shadow-md ring-1 ring-neutral-200/70 backdrop-blur-xs [overflow-wrap:anywhere] sm:text-sm dark:bg-neutral-900/90 dark:text-neutral-100 dark:ring-white/12"
    >
      <span>{words.slice(0, count).join("")}</span>
      {isTyping && (
        <span
          aria-hidden="true"
          className="ml-1 inline-block h-3.5 w-0.5 animate-pulse bg-brand-700 align-middle dark:bg-brand-300"
        />
      )}
    </motion.div>
  );
}

/** Compact left-side reply skeleton pill (only the pill itself has background, outer container is transparent). */
function ReplySkeletonPill({ label }: { label: string }) {
  return (
    <div
      role="status"
      aria-live="polite"
      className="w-fit max-w-[80%] self-start rounded-2xl rounded-bl-xs bg-sand/92 px-3.5 py-2.5 shadow-md ring-1 ring-neutral-200/70 backdrop-blur-xs dark:bg-neutral-900/88 dark:ring-white/12"
    >
      <span className="sr-only">{label}</span>
      <div className="flex flex-col gap-1.5" aria-hidden="true">
        <div className="h-2.5 w-44 animate-pulse rounded-full bg-neutral-900/18 motion-reduce:animate-none dark:bg-white/20" />
        <div className="h-2.5 w-28 animate-pulse rounded-full bg-neutral-900/12 motion-reduce:animate-none dark:bg-white/14" />
      </div>
    </div>
  );
}

export function LiveDocumentScanModal({
  open,
  onClose,
  language,
  autoDetectLanguage,
  voiceAiConfigured,
  isSpeakingReply,
  initialIntro,
  onUnlockAudio,
  onStopSpeakingReply,
  onSpeakReply,
  onDocumentScanned,
  onAskLiveQuestion,
  labels,
}: LiveDocumentScanModalProps) {
  const titleId = useId();
  const reducedMotion = useReducedMotion() ?? false;
  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const messagesScrollRef = useRef<HTMLDivElement | null>(null);
  const scratchCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const captureCanvasRef = useRef<HTMLCanvasElement | null>(null);

  const videoStreamRef = useRef<MediaStream | null>(null);
  const audioStreamRef = useRef<MediaStream | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);

  const gateRef = useRef<LiveScanGate>(new LiveScanGate());
  const scanAbortRef = useRef<AbortController | null>(null);
  const inFlightScanRef = useRef<Promise<ChatImageAttachment | null> | null>(null);
  const latestAttachmentRef = useRef<ChatImageAttachment | undefined>(undefined);
  const introPlayedForOpenRef = useRef<boolean>(false);
  const goodbyePlayedForSessionRef = useRef<boolean>(false);

  const utteranceRecorderRef = useRef<MediaRecorder | null>(null);
  const utteranceChunksRef = useRef<Blob[]>([]);
  const speechRecRef = useRef<BrowserSpeechRec | null>(null);
  const standbyRecRef = useRef<BrowserSpeechRec | null>(null);
  const livePreviewWordsRef = useRef<string>("");
  const lastPreviewWordAtRef = useRef<number>(0);
  const hasFinalSttSegmentRef = useRef<boolean>(false);
  const voiceAbortRef = useRef<AbortController | null>(null);
  const utteranceStartedAtRef = useRef<number>(0);
  const speechAboveSinceRef = useRef<number | null>(null);
  const speakingGuardUntilRef = useRef<number>(0);
  const silenceSinceRef = useRef<number | null>(null);
  const noiseFloorRef = useRef<number>(0.02);

  const [starting, setStarting] = useState(false);
  const [closing, setClosing] = useState(false);
  const [launchPulseKey, setLaunchPulseKey] = useState(0);
  const [cameraError, setCameraError] = useState("");
  const [micAvailable, setMicAvailable] = useState(true);
  const [micNotice, setMicNotice] = useState("");
  const [micMuted, setMicMuted] = useState(false);
  const [textHidden, setTextHidden] = useState(false);
  const [textChatOpen, setTextChatOpen] = useState(false);
  const [draftText, setDraftText] = useState("");
  const textInputRef = useRef<HTMLInputElement | null>(null);

  const [frameStatus, setFrameStatus] = useState<LiveFrameStatus>("initializing");
  const [trackedBox, setTrackedBox] = useState<DetectedObjectBox | null>(null);

  const [audioLevel, setAudioLevel] = useState(0);
  const [voicePhase, setVoicePhase] = useState<
    "listening" | "speaking" | "transcribing" | "thinking"
  >("listening");
  const [isTypingReply, setIsTypingReply] = useState(false);
  const [liveTranscript, setLiveTranscript] = useState("");
  const [bubbles, setBubbles] = useState<LiveChatBubble[]>([]);
  const [voiceError, setVoiceError] = useState("");

  // Refs for callbacks & flags
  const languageRef = useRef(language);
  languageRef.current = language;
  const autoDetectRef = useRef(autoDetectLanguage);
  autoDetectRef.current = autoDetectLanguage;
  const voiceAiConfiguredRef = useRef(voiceAiConfigured);
  voiceAiConfiguredRef.current = voiceAiConfigured;
  const isSpeakingReplyRef = useRef(isSpeakingReply);
  isSpeakingReplyRef.current = isSpeakingReply;
  const micMutedRef = useRef(micMuted);
  micMutedRef.current = micMuted;
  const voicePhaseRef = useRef(voicePhase);
  voicePhaseRef.current = voicePhase;
  const onUnlockAudioRef = useRef(onUnlockAudio);
  onUnlockAudioRef.current = onUnlockAudio;
  const onDocumentScannedRef = useRef(onDocumentScanned);
  onDocumentScannedRef.current = onDocumentScanned;
  const onAskLiveQuestionRef = useRef(onAskLiveQuestion);
  onAskLiveQuestionRef.current = onAskLiveQuestion;
  const onSpeakReplyRef = useRef(onSpeakReply);
  onSpeakReplyRef.current = onSpeakReply;
  const onStopSpeakingReplyRef = useRef(onStopSpeakingReply);
  onStopSpeakingReplyRef.current = onStopSpeakingReply;

  // Mute mic track hardware feed while CivicAI is speaking so loudspeaker audio never echoes or cuts off TTS
  useEffect(() => {
    if (isSpeakingReply) {
      speakingGuardUntilRef.current = Date.now() + POST_TTS_ECHO_GUARD_MS;
    } else if (speakingGuardUntilRef.current > 0) {
      speakingGuardUntilRef.current = Date.now() + POST_TTS_ECHO_GUARD_MS;
    }
    const audioStream = audioStreamRef.current;
    if (audioStream) {
      for (const track of audioStream.getAudioTracks()) {
        track.enabled = !isSpeakingReply && !micMuted;
      }
    }
  }, [isSpeakingReply, micMuted]);

  const scrollBubblesToBottom = useCallback(() => {
    const el = messagesScrollRef.current;
    if (el) {
      el.scrollTop = el.scrollHeight;
    }
  }, []);

  const pushBubble = useCallback((bubble: LiveChatBubble) => {
    setBubbles((prev) => [
      ...prev.slice(-3).map((b) => ({ ...b, animate: false })),
      bubble,
    ]);
  }, []);

  useEffect(() => {
    scrollBubblesToBottom();
  }, [bubbles.length, frameStatus, liveTranscript, scrollBubblesToBottom, voicePhase]);

  const stopStandbyRec = useCallback(() => {
    if (standbyRecRef.current) {
      const rec = standbyRecRef.current;
      standbyRecRef.current = null;
      rec.onresult = null;
      rec.onerror = null;
      rec.onend = null;
      try {
        rec.abort();
      } catch {
        // Ignore abort errors
      }
    }
  }, []);

  const stopSpeechRec = useCallback(() => {
    if (speechRecRef.current) {
      const rec = speechRecRef.current;
      speechRecRef.current = null;
      rec.onresult = null;
      rec.onerror = null;
      rec.onend = null;
      try {
        rec.abort();
      } catch {
        // Ignore browser SpeechRecognition abort errors
      }
    }
  }, []);

  const abortActiveUtterance = useCallback(() => {
    stopStandbyRec();
    stopSpeechRec();
    if (utteranceRecorderRef.current) {
      const rec = utteranceRecorderRef.current;
      utteranceRecorderRef.current = null;
      rec.ondataavailable = null;
      rec.onstop = null;
      if (rec.state !== "inactive") {
        try {
          rec.stop();
        } catch {
          // Ignore stop errors during teardown
        }
      }
    }
    utteranceChunksRef.current = [];
    livePreviewWordsRef.current = "";
    lastPreviewWordAtRef.current = 0;
    hasFinalSttSegmentRef.current = false;
    speechAboveSinceRef.current = null;
    silenceSinceRef.current = null;
    voiceAbortRef.current?.abort();
    voiceAbortRef.current = null;
  }, [stopSpeechRec, stopStandbyRec]);

  const stopAllMedia = useCallback(() => {
    abortActiveUtterance();
    scanAbortRef.current?.abort();
    scanAbortRef.current = null;
    inFlightScanRef.current = null;

    if (audioCtxRef.current) {
      void audioCtxRef.current.close().catch(() => undefined);
      audioCtxRef.current = null;
      analyserRef.current = null;
    }
    if (videoStreamRef.current) {
      for (const track of videoStreamRef.current.getTracks()) track.stop();
      videoStreamRef.current = null;
    }
    if (audioStreamRef.current) {
      for (const track of audioStreamRef.current.getTracks()) track.stop();
      audioStreamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setAudioLevel(0);
  }, [abortActiveUtterance]);

  const playPreloadedGoodbye = useCallback(() => {
    if (goodbyePlayedForSessionRef.current) return;
    goodbyePlayedForSessionRef.current = true;
    const goodbye = labels.personaGoodbye.trim();
    if (!goodbye) {
      onStopSpeakingReplyRef.current();
      return;
    }
    onSpeakReplyRef.current({
      messageId: `live-goodbye-${Date.now()}`,
      spokenText: goodbye,
      replyLanguage: languageRef.current,
    });
  }, [labels.personaGoodbye]);

  // Sync native <dialog> showModal / close lifecycle
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open) {
      setClosing(false);
      setLaunchPulseKey((k) => k + 1);
      if (!dialog.open && typeof dialog.showModal === "function") {
        dialog.showModal();
      }
    } else if (dialog.open && typeof dialog.close === "function") {
      dialog.close();
    }
  }, [open]);

  const getScratchCanvas = () => {
    if (!scratchCanvasRef.current) {
      scratchCanvasRef.current = document.createElement("canvas");
    }
    return scratchCanvasRef.current;
  };

  const getCaptureCanvas = () => {
    if (!captureCanvasRef.current) {
      captureCanvasRef.current = document.createElement("canvas");
    }
    return captureCanvasRef.current;
  };

  // Silent background document extraction
  const performFrameScan = useCallback(
    async (signature?: FrameSignature): Promise<ChatImageAttachment | null> => {
      const video = videoRef.current;
      if (!video) return null;
      if (inFlightScanRef.current) {
        return await inFlightScanRef.current;
      }

      const sig = signature ?? sampleVideoSignature(video, getScratchCanvas());
      if (!sig) return null;

      gateRef.current.markScanStarted(sig, Date.now());
      setFrameStatus("scanning");

      const controller = new AbortController();
      scanAbortRef.current = controller;

      const scanPromise = (async (): Promise<ChatImageAttachment | null> => {
        const startedAt = performance.now();
        try {
          const blob = await captureVideoFrameBlob(video, getCaptureCanvas());
          if (!blob || controller.signal.aborted) {
            gateRef.current.markScanFailed();
            return null;
          }

          const fileName = `live-scan-${Date.now()}.jpg`;
          const context = await civicApi.analyzeChatAttachment(
            blob,
            fileName,
            autoDetectRef.current ? undefined : languageRef.current,
            controller.signal
          );
          if (controller.signal.aborted) return null;

          if (context.isDocument === false) {
            gateRef.current.markScanCompleted(sig, Date.now(), false);
            setFrameStatus("searching");
            setTrackedBox(null);
            return null;
          }

          const previewUrl = URL.createObjectURL(blob);
          const attachment: ChatImageAttachment = {
            fileName,
            context,
            previewUrl,
            extractionMs: Math.max(1, Math.round(performance.now() - startedAt)),
          };

          latestAttachmentRef.current = attachment;
          gateRef.current.markScanCompleted(sig, Date.now(), true);
          setFrameStatus("locked");
          onDocumentScannedRef.current(attachment);
          return attachment;
        } catch {
          gateRef.current.markScanFailed();
          setFrameStatus(latestAttachmentRef.current ? "locked" : "searching");
          return null;
        } finally {
          if (scanAbortRef.current === controller) {
            scanAbortRef.current = null;
          }
          inFlightScanRef.current = null;
        }
      })();

      inFlightScanRef.current = scanPromise;
      return await scanPromise;
    },
    []
  );

  const processSpokenQuestion = useCallback(
    async (transcriptText: string) => {
      const cleaned = transcriptText.trim();
      if (!cleaned) {
        setVoicePhase("listening");
        setLiveTranscript("");
        return;
      }

      setVoiceError("");
      setLiveTranscript("");
      pushBubble({
        id: `live-user-${Date.now()}`,
        role: "user",
        text: cleaned,
      });
      setVoicePhase("thinking");

      try {
        let attachment = latestAttachmentRef.current;
        if (inFlightScanRef.current) {
          const awaited = await inFlightScanRef.current;
          if (awaited) attachment = awaited;
        } else if (videoRef.current) {
          const currentSig = sampleVideoSignature(videoRef.current, getScratchCanvas());
          if (
            currentSig &&
            currentSig.detectedObject &&
            (!attachment || gateRef.current.hasSceneChangedSinceLastScan(currentSig))
          ) {
            const fresh = await performFrameScan(currentSig);
            if (fresh) attachment = fresh;
          }
        }

        const turn = await onAskLiveQuestionRef.current(cleaned, attachment);
        if (turn) {
          const toSpeak = (turn.spokenText || turn.replyText).trim();
          if (toSpeak) {
            speakingGuardUntilRef.current = Date.now() + 1_800;
            stopStandbyRec();
            // Keep "thinking" skeleton visible until the exact millisecond audio begins playing,
            // then reveal and type words in lockstep with CivicAI's voice!
            let revealed = false;
            const revealSyncedBubble = (durationMs?: number) => {
              if (revealed) return;
              revealed = true;
              setVoicePhase("listening");
              pushBubble({
                id: turn.messageId,
                role: "assistant",
                text: turn.replyText,
                animate: true,
                durationMs,
              });
            };
            const safetyTimer = window.setTimeout(() => revealSyncedBubble(undefined), 1_600);
            onSpeakReplyRef.current({
              messageId: turn.messageId,
              spokenText: toSpeak,
              replyLanguage: turn.language,
              bundledAudio: turn.liveAudio,
              onAudioStart: (durationMs) => {
                window.clearTimeout(safetyTimer);
                revealSyncedBubble(durationMs);
              },
            });
          } else {
            setVoicePhase("listening");
            pushBubble({
              id: turn.messageId,
              role: "assistant",
              text: turn.replyText,
              animate: true,
            });
          }
        } else {
          setVoicePhase("listening");
        }
      } catch (err) {
        if (!(err instanceof Error && err.name === "AbortError")) {
          setVoiceError(err instanceof Error ? err.message : labels.scanFailed);
        }
        setVoicePhase("listening");
      } finally {
        setLiveTranscript("");
      }
    },
    [labels.scanFailed, performFrameScan, pushBubble]
  );

  const finishUtteranceRecording = useCallback(() => {
    const fastPreviewText = livePreviewWordsRef.current.trim();

    // Fast-path (Live mode only): if browser SpeechRecognition already captured words live,
    // skip /api/voice/transcribe completely and send straight to /api/chat in 0ms!
    if (fastPreviewText) {
      stopSpeechRec();
      if (utteranceRecorderRef.current) {
        const rec = utteranceRecorderRef.current;
        utteranceRecorderRef.current = null;
        rec.ondataavailable = null;
        rec.onstop = null;
        if (rec.state !== "inactive") {
          try {
            rec.stop();
          } catch {
            // Ignore recorder stop errors
          }
        }
      }
      utteranceChunksRef.current = [];
      livePreviewWordsRef.current = "";
      lastPreviewWordAtRef.current = 0;
      hasFinalSttSegmentRef.current = false;
      void processSpokenQuestion(fastPreviewText);
      return;
    }

    const rec = utteranceRecorderRef.current;
    if (rec && rec.state === "recording") {
      try {
        rec.stop();
        return;
      } catch {
        // Fall through if recorder stop throws
      }
    }
    stopSpeechRec();
    livePreviewWordsRef.current = "";
    lastPreviewWordAtRef.current = 0;
    hasFinalSttSegmentRef.current = false;
    setVoicePhase("listening");
  }, [processSpokenQuestion, stopSpeechRec]);

  const attachActiveSpeechHandlers = useCallback((sr: BrowserSpeechRec, seedPrefix = "") => {
    sr.onresult = (event) => {
      let text = seedPrefix ? `${seedPrefix} ` : "";
      let sawFinal = false;
      for (let i = 0; i < event.results.length; i++) {
        const res = event.results[i];
        if (res.isFinal) sawFinal = true;
        text += `${res[0]?.transcript ?? ""} `;
      }
      if (sawFinal) {
        hasFinalSttSegmentRef.current = true;
      }
      const trimmed = text.trim();
      if (trimmed) {
        livePreviewWordsRef.current = trimmed;
        lastPreviewWordAtRef.current = Date.now();
        setLiveTranscript(trimmed);
      }
    };
    sr.onerror = () => {
      if (speechRecRef.current === sr) speechRecRef.current = null;
    };
    sr.onend = () => {
      if (speechRecRef.current === sr) speechRecRef.current = null;
    };
    speechRecRef.current = sr;
  }, []);

  const beginUtteranceRecording = useCallback(
    (seedTranscript = "", promotedRec?: BrowserSpeechRec, sawInitialFinal = false) => {
      if (
        utteranceRecorderRef.current ||
        voicePhaseRef.current !== "listening" ||
        micMutedRef.current
      ) {
        return;
      }

      // Promote already-running standby SpeechRecognition without aborting it (zero 500ms restart gap!)
      const activeStandby = promotedRec ?? standbyRecRef.current;
      if (activeStandby) {
        standbyRecRef.current = null;
      } else {
        stopStandbyRec();
      }

      if (isSpeakingReplyRef.current) {
        onStopSpeakingReplyRef.current();
      }

      const audioStream = audioStreamRef.current;
      const SpeechRec = getSpeechRecCtor();
      livePreviewWordsRef.current = seedTranscript;
      lastPreviewWordAtRef.current = seedTranscript ? Date.now() : 0;
      hasFinalSttSegmentRef.current = sawInitialFinal;
      setLiveTranscript(seedTranscript);
      setVoiceError("");
      utteranceStartedAtRef.current = Date.now();
      silenceSinceRef.current = null;
      setVoicePhase("speaking");

      if (activeStandby) {
        attachActiveSpeechHandlers(activeStandby);
      } else if (SpeechRec) {
        try {
          const sr = new SpeechRec();
          sr.lang = RECOGNITION_LANG[languageRef.current];
          sr.continuous = true;
          sr.interimResults = true;
          attachActiveSpeechHandlers(sr, seedTranscript);
          sr.start();
        } catch {
          speechRecRef.current = null;
        }
      }

      if (!audioStream || typeof MediaRecorder === "undefined") {
        return;
      }

      let recorder: MediaRecorder;
      const mimeType = pickAudioMimeType();
      try {
        recorder = mimeType
          ? new MediaRecorder(audioStream, { mimeType })
          : new MediaRecorder(audioStream);
      } catch {
        return;
      }

      utteranceChunksRef.current = [];
      recorder.ondataavailable = (event) => {
        if (event.data.size > 0) {
          utteranceChunksRef.current.push(event.data);
        }
      };

      recorder.onstop = () => {
        stopSpeechRec();
        utteranceRecorderRef.current = null;
        const chunks = utteranceChunksRef.current;
        utteranceChunksRef.current = [];
        const previewWords = livePreviewWordsRef.current.trim();
        livePreviewWordsRef.current = "";
        lastPreviewWordAtRef.current = 0;
        hasFinalSttSegmentRef.current = false;

        if (micMutedRef.current) {
          setLiveTranscript("");
          setVoicePhase("listening");
          return;
        }

        // Fast-path: if browser SpeechRecognition captured words before stop, skip /api/voice/transcribe
        if (previewWords) {
          void processSpokenQuestion(previewWords);
          return;
        }

        const blob = new Blob(chunks, {
          type: recorder.mimeType || mimeType || "audio/webm",
        });

        if (blob.size < 120) {
          setLiveTranscript("");
          setVoicePhase("listening");
          return;
        }

        // Fallback to /api/voice/transcribe ONLY when browser SpeechRecognition produced no words
        setVoicePhase("transcribing");
        const controller = new AbortController();
        voiceAbortRef.current = controller;

        void civicApi
          .transcribeAudio(
            blob,
            autoDetectRef.current ? undefined : languageRef.current,
            controller.signal
          )
          .then((res) => {
            if (controller.signal.aborted) return;
            const finalTranscript = res.transcript.trim();
            if (!finalTranscript) {
              setLiveTranscript("");
              setVoicePhase("listening");
              return;
            }
            void processSpokenQuestion(finalTranscript);
          })
          .catch((err) => {
            if (controller.signal.aborted || (err instanceof Error && err.name === "AbortError")) {
              return;
            }
            if (err instanceof CivicApiError && err.code === "VOICE_EMPTY") {
              setLiveTranscript("");
              setVoicePhase("listening");
              return;
            }
            setVoiceError(err instanceof Error ? err.message : labels.scanFailed);
            setLiveTranscript("");
            setVoicePhase("listening");
          })
          .finally(() => {
            if (voiceAbortRef.current === controller) {
              voiceAbortRef.current = null;
            }
          });
      };

      utteranceRecorderRef.current = recorder;
      recorder.start(220);
    },
    [attachActiveSpeechHandlers, labels.scanFailed, processSpokenQuestion, stopSpeechRec, stopStandbyRec]
  );

  // Reveal initial intro bubble at the exact moment its audio starts playing (without restarting camera stream)
  useEffect(() => {
    if (!open || introPlayedForOpenRef.current || !initialIntro?.text) return;
    introPlayedForOpenRef.current = true;
    speakingGuardUntilRef.current = Date.now() + 1_600;
    setBubbles([
      {
        id: initialIntro.id,
        role: "assistant",
        text: initialIntro.text,
        animate: true,
        durationMs: initialIntro.durationMs,
      },
    ]);
  }, [initialIntro, open]);

  // Open back camera + microphone stream
  useEffect(() => {
    if (!open) {
      stopAllMedia();
      gateRef.current.reset();
      latestAttachmentRef.current = undefined;
      introPlayedForOpenRef.current = false;
      setTrackedBox(null);
      setCameraError("");
      setVoiceError("");
      setMicNotice("");
      setLiveTranscript("");
      setIsTypingReply(false);
      setTextChatOpen(false);
      setDraftText("");
      setBubbles([]);
      setFrameStatus("initializing");
      setVoicePhase("listening");
      return;
    }

    let cancelled = false;
    goodbyePlayedForSessionRef.current = false;
    setCameraError("");
    setMicNotice("");
    setStarting(true);
    stopAllMedia();
    gateRef.current.reset();

    if (typeof navigator === "undefined" || !navigator.mediaDevices?.getUserMedia) {
      setStarting(false);
      setCameraError(labels.unsupported);
      return;
    }

    const startLiveStreams = async () => {
      let combinedStream: MediaStream | null = null;
      let gotAudio = false;

      try {
        combinedStream = await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: { ideal: "environment" },
            width: { ideal: 1280 },
            height: { ideal: 720 },
          },
          audio: {
            echoCancellation: true,
            noiseSuppression: true,
            autoGainControl: true,
          },
        });
        gotAudio = combinedStream.getAudioTracks().length > 0;
      } catch {
        try {
          combinedStream = await navigator.mediaDevices.getUserMedia({
            video: {
              facingMode: { ideal: "environment" },
              width: { ideal: 1280 },
              height: { ideal: 720 },
            },
            audio: false,
          });
          gotAudio = false;
          if (!cancelled) {
            setMicNotice(labels.micDeniedNotice);
          }
        } catch (camErr) {
          if (cancelled) return;
          setStarting(false);
          const errName =
            camErr instanceof DOMException || camErr instanceof Error ? camErr.name : "";
          if (errName === "NotAllowedError" || errName === "PermissionDeniedError") {
            setCameraError(labels.cameraDenied);
          } else {
            setCameraError(labels.unsupported);
          }
          return;
        }
      }

      if (cancelled || !combinedStream) {
        if (combinedStream) {
          for (const track of combinedStream.getTracks()) track.stop();
        }
        return;
      }

      const videoOnly = new MediaStream(combinedStream.getVideoTracks());
      videoStreamRef.current = videoOnly;

      if (gotAudio) {
        const audioOnly = new MediaStream(combinedStream.getAudioTracks());
        for (const track of audioOnly.getAudioTracks()) {
          track.enabled = !isSpeakingReplyRef.current && !micMutedRef.current;
        }
        audioStreamRef.current = audioOnly;
        setMicAvailable(true);

        const AudioCtx =
          window.AudioContext ??
          (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
        if (AudioCtx) {
          try {
            const ctx = new AudioCtx();
            void ctx.resume().catch(() => undefined);
            const source = ctx.createMediaStreamSource(audioOnly);
            const analyser = ctx.createAnalyser();
            analyser.fftSize = 256;
            analyser.smoothingTimeConstant = 0.55;
            source.connect(analyser);
            audioCtxRef.current = ctx;
            analyserRef.current = analyser;
          } catch {
            // Standby SpeechRecognition & mic tap remain active
          }
        }
      } else {
        setMicAvailable(false);
      }

      if (videoRef.current) {
        videoRef.current.srcObject = videoOnly;
        await videoRef.current.play().catch(() => undefined);
      }

      if (!cancelled) {
        setStarting(false);
        setFrameStatus("searching");
      }
    };

    void startLiveStreams();

    return () => {
      cancelled = true;
      stopAllMedia();
    };
  }, [
    open,
    labels.cameraDenied,
    labels.micDeniedNotice,
    labels.unsupported,
    stopAllMedia,
  ]);

  // Continuous standby SpeechRecognition listener
  useEffect(() => {
    if (
      !open ||
      starting ||
      closing ||
      !micAvailable ||
      micMuted ||
      isSpeakingReply ||
      voicePhase !== "listening"
    ) {
      stopStandbyRec();
      return;
    }

    const SpeechRec = getSpeechRecCtor();
    if (!SpeechRec) return;

    let active = true;
    const launchStandby = () => {
      if (
        !active ||
        standbyRecRef.current ||
        voicePhaseRef.current !== "listening" ||
        micMutedRef.current ||
        isSpeakingReplyRef.current
      ) {
        return;
      }
      const guardWait = speakingGuardUntilRef.current - Date.now();
      if (guardWait > 0) {
        window.setTimeout(launchStandby, guardWait + 40);
        return;
      }
      try {
        const rec = new SpeechRec();
        rec.lang = RECOGNITION_LANG[languageRef.current];
        rec.continuous = true;
        rec.interimResults = true;
        rec.onresult = (event) => {
          let words = "";
          let sawFinal = false;
          for (let i = 0; i < event.results.length; i++) {
            const res = event.results[i];
            if (res.isFinal) sawFinal = true;
            words += `${res[0]?.transcript ?? ""} `;
          }
          const trimmed = words.trim();
          if (trimmed && voicePhaseRef.current === "listening" && !micMutedRef.current) {
            standbyRecRef.current = null;
            beginUtteranceRecording(trimmed, rec, sawFinal);
          }
        };
        rec.onerror = () => {
          standbyRecRef.current = null;
        };
        rec.onend = () => {
          if (standbyRecRef.current === rec) {
            standbyRecRef.current = null;
            if (
              active &&
              voicePhaseRef.current === "listening" &&
              !micMutedRef.current &&
              !isSpeakingReplyRef.current
            ) {
              window.setTimeout(launchStandby, 250);
            }
          }
        };
        standbyRecRef.current = rec;
        rec.start();
      } catch {
        standbyRecRef.current = null;
      }
    };

    launchStandby();
    return () => {
      active = false;
      stopStandbyRec();
    };
  }, [
    beginUtteranceRecording,
    closing,
    isSpeakingReply,
    micAvailable,
    micMuted,
    open,
    starting,
    stopStandbyRec,
    voicePhase,
  ]);

  // Continuous real-time document object detector & bounding-box tracker
  useEffect(() => {
    if (!open || starting || closing || Boolean(cameraError)) return;

    const timer = window.setInterval(() => {
      const video = videoRef.current;
      if (!video || inFlightScanRef.current) return;
      const sig = sampleVideoSignature(video, getScratchCanvas());
      if (!sig) return;

      const decision = gateRef.current.evaluate(sig, Date.now());
      setFrameStatus(decision.status);
      setTrackedBox(decision.trackedBox);

      if (decision.shouldScan) {
        void performFrameScan(sig);
      }
    }, FRAME_SAMPLE_INTERVAL_MS);

    return () => window.clearInterval(timer);
  }, [cameraError, closing, open, performFrameScan, starting]);

  // High-sensitivity Web Audio VAD + barge-in + automatic utterance completion
  useEffect(() => {
    if (!open || starting || closing || !micAvailable) return;

    const timeDomain = new Uint8Array(256);
    let smoothed = 0;

    const timer = window.setInterval(() => {
      const now = Date.now();
      const analyser = analyserRef.current;

      if (analyser) {
        if (audioCtxRef.current?.state === "suspended") {
          void audioCtxRef.current.resume().catch(() => undefined);
        }

        analyser.getByteTimeDomainData(timeDomain);
        let sumSquares = 0;
        for (let i = 0; i < timeDomain.length; i++) {
          const centered = (timeDomain[i] - 128) / 128;
          sumSquares += centered * centered;
        }
        const rms = Math.sqrt(sumSquares / timeDomain.length);
        const scaled = Math.min(1, rms * 6.2);
        smoothed = smoothed * 0.58 + scaled * 0.42;
        setAudioLevel(micMutedRef.current ? 0 : smoothed);
      }

      if (
        micMutedRef.current ||
        isSpeakingReplyRef.current ||
        now < speakingGuardUntilRef.current ||
        voicePhaseRef.current === "transcribing" ||
        voicePhaseRef.current === "thinking"
      ) {
        speechAboveSinceRef.current = null;
        silenceSinceRef.current = null;
        return;
      }

      if (voicePhaseRef.current === "listening") {
        if (!analyser) return;
        if (smoothed < noiseFloorRef.current * 1.8) {
          noiseFloorRef.current = Math.max(
            0.012,
            Math.min(0.065, noiseFloorRef.current * 0.96 + smoothed * 0.04)
          );
        }
        const startThreshold = Math.max(0.044, noiseFloorRef.current * 2.05);
        if (smoothed >= startThreshold) {
          if (speechAboveSinceRef.current === null) {
            speechAboveSinceRef.current = now;
          } else if (now - speechAboveSinceRef.current >= SPEECH_START_HOLD_MS) {
            speechAboveSinceRef.current = null;
            beginUtteranceRecording();
          }
        } else {
          speechAboveSinceRef.current = null;
        }
        return;
      }

      if (voicePhaseRef.current === "speaking") {
        const elapsed = now - utteranceStartedAtRef.current;
        if (elapsed >= MAX_UTTERANCE_MS) {
          finishUtteranceRecording();
          return;
        }

        if (
          lastPreviewWordAtRef.current > 0 &&
          now - lastPreviewWordAtRef.current >=
            (hasFinalSttSegmentRef.current ? SPEECH_END_AFTER_FINAL_STT_MS : STT_WORD_IDLE_SUBMIT_MS) &&
          (!analyser || smoothed < Math.max(0.042, noiseFloorRef.current * 1.55))
        ) {
          finishUtteranceRecording();
          return;
        }

        if (!analyser) return;
        const endThreshold = Math.max(0.036, noiseFloorRef.current * 1.5);
        const requiredSilenceMs = hasFinalSttSegmentRef.current
          ? SPEECH_END_AFTER_FINAL_STT_MS
          : SPEECH_END_SILENCE_MS;

        if (smoothed < endThreshold) {
          if (silenceSinceRef.current === null) {
            silenceSinceRef.current = now;
          } else if (
            elapsed >= MIN_UTTERANCE_MS &&
            now - silenceSinceRef.current >= requiredSilenceMs
          ) {
            silenceSinceRef.current = null;
            finishUtteranceRecording();
          }
        } else {
          silenceSinceRef.current = null;
        }
      }
    }, VAD_POLL_INTERVAL_MS);

    return () => window.clearInterval(timer);
  }, [beginUtteranceRecording, closing, finishUtteranceRecording, micAvailable, open, starting]);

  const handleClose = () => {
    if (closing) return;
    stopAllMedia();
    playPreloadedGoodbye();
    if (reducedMotion) {
      onClose();
      return;
    }
    setClosing(true);
    window.setTimeout(() => {
      setClosing(false);
      onClose();
    }, 180);
  };

  const handleMicButtonPress = () => {
    onUnlockAudioRef.current();
    if (audioCtxRef.current?.state === "suspended") {
      void audioCtxRef.current.resume().catch(() => undefined);
    }
    if (isSpeakingReply) {
      speakingGuardUntilRef.current = 0;
      onStopSpeakingReply();
      setMicMuted(false);
      if (audioStreamRef.current) {
        for (const track of audioStreamRef.current.getAudioTracks()) {
          track.enabled = true;
        }
      }
      beginUtteranceRecording();
      return;
    }
    if (voicePhase === "speaking") {
      finishUtteranceRecording();
      return;
    }
    if (!micMuted) {
      abortActiveUtterance();
      setVoicePhase("listening");
      setLiveTranscript("");
      setMicMuted(true);
    } else {
      setMicMuted(false);
    }
  };

  const handleToggleTextChat = () => {
    onUnlockAudioRef.current();
    setTextChatOpen((prev) => {
      const next = !prev;
      if (next) {
        setTextHidden(false);
        window.setTimeout(() => textInputRef.current?.focus(), 40);
      }
      return next;
    });
  };

  const handleSendTypedMessage = (event: React.FormEvent) => {
    event.preventDefault();
    const cleaned = draftText.trim();
    if (!cleaned || voicePhase === "thinking" || voicePhase === "transcribing") return;
    onUnlockAudioRef.current();
    if (isSpeakingReply) {
      speakingGuardUntilRef.current = 0;
      onStopSpeakingReply();
    }
    abortActiveUtterance();
    setDraftText("");
    setTextHidden(false);
    void processSpokenQuestion(cleaned);
  };

  const liveOrbState: AiOrbState = cameraError
    ? "error"
    : isTypingReply || isSpeakingReply
    ? "streaming"
    : voicePhase === "thinking"
    ? "reasoning"
    : voicePhase === "transcribing" || starting
    ? "thinking"
    : frameStatus === "scanning"
    ? "tool-call"
    : voicePhase === "speaking" || (!micMuted && micAvailable)
    ? "listening"
    : "idle";

  const orbScale =
    !micMuted && micAvailable && voicePhase === "speaking"
      ? 1.55 + Math.min(0.38, audioLevel * 0.45)
      : isSpeakingReply || isTypingReply
      ? 1.62
      : 1.5;

  const waitingForInitialIntroAudio = open && !initialIntro && bubbles.length === 0;

  const hasVisibleMessagesOrSkeletons =
    waitingForInitialIntroAudio ||
    bubbles.length > 0 ||
    voicePhase === "speaking" ||
    voicePhase === "transcribing" ||
    voicePhase === "thinking" ||
    frameStatus === "scanning" ||
    Boolean(voiceError || micNotice);

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      onClose={() => {
        stopAllMedia();
        if (open) {
          playPreloadedGoodbye();
          onClose();
        }
      }}
      className="m-0 h-dvh max-h-dvh w-screen max-w-none overflow-hidden border-0 bg-neutral-950 p-0 text-white open:block"
    >
      <h1 id={titleId} className="sr-only">
        {labels.title}
      </h1>

      <motion.div
        key={`live-portal-${launchPulseKey}`}
        initial={reducedMotion ? false : { opacity: 0, scale: 0.94 }}
        animate={closing ? { opacity: 0, scale: 0.96 } : { opacity: 1, scale: 1 }}
        transition={
          reducedMotion
            ? { duration: 0 }
            : closing
            ? { duration: 0.18, ease: "easeIn" }
            : { duration: 0.36, ease: [0.22, 1, 0.36, 1] }
        }
        className="relative h-full w-full overflow-hidden bg-neutral-950"
      >
        {/* Full-Screen Live Rear Camera Preview */}
        {cameraError ? (
          <div className="flex h-full flex-col items-center justify-center gap-3 px-6 text-center">
            <AlertCircle className="h-9 w-9 text-brand-300" aria-hidden="true" />
            <p className={cn("max-w-md text-sm text-neutral-100", TEXT_SHADOW_CLASS)}>
              {cameraError}
            </p>
          </div>
        ) : (
          <video
            ref={videoRef}
            autoPlay
            playsInline
            muted
            className="absolute inset-0 h-full w-full object-cover"
          />
        )}

        {/* Frameless Close Icon (No Top Bar) */}
        <button
          type="button"
          aria-label={labels.close}
          title={labels.close}
          onClick={handleClose}
          className="absolute top-[max(0.75rem,env(safe-area-inset-top,0px))] right-3 z-30 grid min-h-11 min-w-11 cursor-pointer place-items-center text-white/80 drop-shadow-[0_1px_6px_rgba(0,0,0,0.85)] transition-opacity hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
        >
          <X className="h-6 w-6" aria-hidden="true" />
        </button>

        {/* Subtle Object-Detection Corner Reticle */}
        {!starting && !cameraError && trackedBox && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 z-10 overflow-hidden"
          >
            <div
              className="absolute rounded-2xl transition-all duration-200 ease-out"
              style={{
                left: `${(trackedBox.x * 100).toFixed(1)}%`,
                top: `${(trackedBox.y * 100).toFixed(1)}%`,
                width: `${(trackedBox.width * 100).toFixed(1)}%`,
                height: `${(trackedBox.height * 100).toFixed(1)}%`,
              }}
            >
              <span
                className={cn(
                  "absolute top-0 left-0 h-5 w-5 rounded-tl-xl border-t-3 border-l-3",
                  frameStatus === "locked" ? "border-emerald-400" : "border-sand"
                )}
              />
              <span
                className={cn(
                  "absolute top-0 right-0 h-5 w-5 rounded-tr-xl border-t-3 border-r-3",
                  frameStatus === "locked" ? "border-emerald-400" : "border-sand"
                )}
              />
              <span
                className={cn(
                  "absolute bottom-0 left-0 h-5 w-5 rounded-bl-xl border-b-3 border-l-3",
                  frameStatus === "locked" ? "border-emerald-400" : "border-sand"
                )}
              />
              <span
                className={cn(
                  "absolute bottom-0 right-0 h-5 w-5 rounded-br-xl border-b-3 border-r-3",
                  frameStatus === "locked" ? "border-emerald-400" : "border-sand"
                )}
              />
              {frameStatus === "scanning" && (
                <div
                  className="absolute inset-x-2 top-3 h-0.5 rounded-full bg-gradient-to-r from-transparent via-gold to-transparent motion-reduce:hidden"
                  style={{ animation: "live-scan-beam 1.5s ease-in-out infinite" }}
                />
              )}
            </div>
          </div>
        )}

        {/* Centered Reactive AiOrb in Middle of Live Screen WITHOUT Background + Launch Ripple Animation */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-15 flex items-center justify-center"
        >
          {!reducedMotion && (
            <>
              <motion.span
                key={`ripple-1-${launchPulseKey}`}
                initial={{ opacity: 0.75, scale: 0.5 }}
                animate={{ opacity: 0, scale: 2.8 }}
                transition={{ duration: 1.05, ease: "easeOut" }}
                className="absolute h-20 w-20 rounded-full border border-sand/70"
              />
              <motion.span
                key={`ripple-2-${launchPulseKey}`}
                initial={{ opacity: 0.55, scale: 0.4 }}
                animate={{ opacity: 0, scale: 2.2 }}
                transition={{ duration: 0.95, delay: 0.14, ease: "easeOut" }}
                className="absolute h-20 w-20 rounded-full border border-brand-300/70"
              />
            </>
          )}

          <motion.div
            initial={reducedMotion ? false : { opacity: 0, scale: 0.35 }}
            animate={{ opacity: 1, scale: orbScale }}
            transition={
              reducedMotion
                ? { duration: 0 }
                : { type: "spring", stiffness: 220, damping: 20 }
            }
            className="dark drop-shadow-[0_2px_14px_rgba(0,0,0,0.85)]"
          >
            <AiOrb
              decorative
              size="lg"
              state={liveOrbState}
              colorToken="--color-sand"
              settleMs={30000}
            />
          </motion.div>
        </div>

        {/* Hideable Two-Sided Message & Reply Pills Over Lower Live Preview (NO Outer Container Background!) */}
        {hasVisibleMessagesOrSkeletons && (
          <div
            className={cn(
              "absolute inset-x-4 z-20 mx-auto flex w-full max-w-lg flex-col gap-2 transition-[bottom] duration-200",
              textChatOpen ? "bottom-40" : "bottom-24"
            )}
          >
            <button
              type="button"
              aria-label={textHidden ? labels.showText : labels.hideText}
              title={textHidden ? labels.showText : labels.hideText}
              onClick={() => setTextHidden((prev) => !prev)}
              className={cn(
                "grid min-h-9 min-w-9 cursor-pointer place-items-center self-center rounded-full text-white/85 transition-opacity hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white",
                TEXT_SHADOW_CLASS
              )}
            >
              {textHidden ? (
                <Captions className="h-4 w-4" aria-hidden="true" />
              ) : (
                <CaptionsOff className="h-4 w-4" aria-hidden="true" />
              )}
            </button>

            <AnimatePresence initial={false}>
              {!textHidden && (
                <motion.div
                  initial={reducedMotion ? false : { opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: 6 }}
                  transition={{ duration: 0.18 }}
                  ref={messagesScrollRef}
                  aria-live="polite"
                  className="flex max-h-40 w-full flex-col gap-2 overflow-y-auto px-1"
                >
                  {(voiceError || micNotice) && (
                    <div
                      role="alert"
                      className="w-fit max-w-[85%] self-center rounded-2xl bg-brand-900/90 px-3 py-1.5 text-xs text-brand-100 shadow-md backdrop-blur-xs"
                    >
                      {voiceError || micNotice}
                    </div>
                  )}

                  {/* Two-Sided Messages: User on Right, CivicAI Reply on Left (Only Text Part Has Pill Background) */}
                  {bubbles.slice(-3).map((b) =>
                    b.role === "user" ? (
                      <motion.div
                        key={b.id}
                        initial={reducedMotion ? false : { opacity: 0, y: 8, scale: 0.96 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        transition={{ duration: 0.18 }}
                        className="w-fit max-w-[82%] self-end rounded-2xl rounded-br-xs bg-brand-700/92 px-3.5 py-2 text-xs leading-relaxed text-white shadow-md backdrop-blur-xs [overflow-wrap:anywhere] sm:text-sm dark:bg-brand-600/92"
                      >
                        {b.text}
                      </motion.div>
                    ) : (
                      <LiveTypingReplyPill
                        key={b.id}
                        text={b.text}
                        animate={Boolean(b.animate)}
                        durationMs={b.durationMs}
                        language={language}
                        onProgress={scrollBubblesToBottom}
                        onTypingChange={setIsTypingReply}
                      />
                    )
                  )}

                  {/* Right-Side User Live Speech / Transcribing Pill */}
                  {(voicePhase === "speaking" || voicePhase === "transcribing") && (
                    <div className="w-fit max-w-[82%] self-end rounded-2xl rounded-br-xs bg-brand-700/88 px-3.5 py-2 text-xs leading-relaxed text-white shadow-md backdrop-blur-xs [overflow-wrap:anywhere] sm:text-sm dark:bg-brand-600/88">
                      {liveTranscript ? (
                        <span>
                          {liveTranscript}
                          {voicePhase === "speaking" && (
                            <span
                              aria-hidden="true"
                              className="ml-1 inline-block h-3 w-0.5 animate-pulse bg-white align-middle"
                            />
                          )}
                        </span>
                      ) : (
                        <div className="flex items-center gap-1.5 py-0.5" aria-hidden="true">
                          <span className="h-2 w-16 animate-pulse rounded-full bg-white/45" />
                          <span className="h-2 w-10 animate-pulse rounded-full bg-white/30" />
                        </div>
                      )}
                    </div>
                  )}

                  {/* Left-Side CivicAI Thinking / Intro Audio Sync / Document Scan Skeleton Pill */}
                  {(waitingForInitialIntroAudio ||
                    voicePhase === "thinking" ||
                    (frameStatus === "scanning" && bubbles.length === 0)) && (
                    <ReplySkeletonPill
                      label={
                        voicePhase === "thinking" ? labels.thinking : labels.scanningDoc
                      }
                    />
                  )}
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        )}

        {/* Optional Floating Live Text Input Pill (Icon-Only Send Button, No Text in Button) */}
        <AnimatePresence initial={false}>
          {textChatOpen && (
            <motion.form
              initial={reducedMotion ? false : { opacity: 0, y: 12, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 10, scale: 0.96 }}
              transition={{ duration: 0.18 }}
              onSubmit={handleSendTypedMessage}
              className="absolute inset-x-4 bottom-22 z-25 mx-auto flex w-full max-w-md items-center gap-2 rounded-full bg-neutral-950/78 py-1.5 pr-1.5 pl-4 ring-1 ring-white/25 backdrop-blur-md"
            >
              <input
                ref={textInputRef}
                type="text"
                value={draftText}
                onChange={(e) => setDraftText(e.target.value)}
                placeholder={labels.textPlaceholder}
                maxLength={600}
                disabled={voicePhase === "thinking" || voicePhase === "transcribing"}
                className="min-w-0 flex-1 bg-transparent text-base text-white placeholder:text-white/55 focus:outline-none disabled:opacity-50 sm:text-sm"
              />
              <button
                type="submit"
                disabled={
                  !draftText.trim() ||
                  voicePhase === "thinking" ||
                  voicePhase === "transcribing"
                }
                aria-label={labels.sendTextMessage}
                title={labels.sendTextMessage}
                className="grid h-10 w-10 shrink-0 cursor-pointer place-items-center rounded-full bg-brand-700 text-white transition-colors hover:bg-brand-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white disabled:opacity-40"
              >
                <Send className="h-4 w-4" aria-hidden="true" />
              </button>
            </motion.form>
          )}
        </AnimatePresence>

        {/* Bottom Area: Icon-Only Mic & Text Message Buttons (No Text Inside Buttons) */}
        <motion.div
          initial={reducedMotion ? false : { opacity: 0, y: 24, scale: 0.85 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={
            reducedMotion
              ? { duration: 0 }
              : { delay: 0.08, type: "spring", stiffness: 260, damping: 22 }
          }
          className="pointer-events-none absolute inset-x-0 bottom-0 z-25 flex items-center justify-center gap-3.5 pb-[max(1.25rem,env(safe-area-inset-bottom,0px))]"
        >
          <button
            type="button"
            disabled={!micAvailable}
            aria-label={
              voicePhase === "speaking"
                ? labels.sendVoiceNow
                : micMuted
                ? labels.unmuteMic
                : labels.muteMic
            }
            title={
              voicePhase === "speaking"
                ? labels.sendVoiceNow
                : micMuted
                ? labels.unmuteMic
                : labels.muteMic
            }
            onClick={handleMicButtonPress}
            className={cn(
              "pointer-events-auto grid h-14 w-14 cursor-pointer place-items-center rounded-full shadow-[0_4px_20px_rgba(0,0,0,0.45)] transition-all focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white disabled:opacity-40",
              micMuted || !micAvailable
                ? "bg-neutral-900/75 text-white/70 ring-1 ring-white/25 hover:bg-neutral-900"
                : voicePhase === "speaking"
                ? "scale-105 bg-brand-700 text-white ring-4 ring-sand/60 hover:bg-brand-800"
                : "bg-brand-700 text-white ring-2 ring-white/30 hover:bg-brand-800"
            )}
          >
            {voicePhase === "transcribing" || voicePhase === "thinking" ? (
              <Loader2 className="h-6 w-6 animate-spin" aria-hidden="true" />
            ) : micMuted || !micAvailable ? (
              <MicOff className="h-6 w-6" aria-hidden="true" />
            ) : (
              <Mic className="h-6 w-6" aria-hidden="true" />
            )}
          </button>

          <button
            type="button"
            aria-label={labels.toggleTextChat}
            title={labels.toggleTextChat}
            aria-expanded={textChatOpen}
            onClick={handleToggleTextChat}
            className={cn(
              "pointer-events-auto grid h-14 w-14 cursor-pointer place-items-center rounded-full shadow-[0_4px_20px_rgba(0,0,0,0.45)] transition-all focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white",
              textChatOpen
                ? "bg-sand text-brand-800 ring-2 ring-white/50 hover:bg-white"
                : "bg-neutral-900/78 text-white ring-1 ring-white/25 hover:bg-neutral-900"
            )}
          >
            <MessageSquare className="h-5 w-5" aria-hidden="true" />
          </button>
        </motion.div>
      </motion.div>
    </dialog>
  );
}
