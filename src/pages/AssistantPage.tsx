import React, { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  ArrowRight,
  CheckCircle2,
  FileCheck2,
  FileText,
  History,
  MessageSquarePlus,
  RotateCcw,
  ScanLine,
  X,
} from 'lucide-react';
import { WorkspaceShell } from '@/src/components/layout/AppShell';
import { RecentChats } from '@/src/components/assistant/RecentChats';
import { ChatTypePicker } from '@/src/components/assistant/ChatTypePicker';
import { HelperOffer } from '@/src/components/assistant/HelperOffer';
import { askAboutScreenshot, ScreenshotAnswer } from '@/src/components/assistant/ScreenshotAnswer';
import { Sheet } from '@/src/components/ui/sheet';
import { imageFromTransfer } from '@/src/lib/media/filledSample';
import { openImage } from '@/src/components/ui/image-viewer';
import {
  type AgentActivity,
  AiOrb,
  AiOrbStatus,
  orbStateFor,
} from '@/src/components/ui/ai-orb';
import { Button } from '@/src/components/ui/button';
import { CameraCaptureModal } from '@/src/components/ui/camera-capture-modal';
import {
  LiveDocumentScanModal,
  type LiveTurnResult,
} from '@/src/components/ui/live-document-scan-modal';
import GlyphMoundVoiceInput from '@/src/components/ui/glyph-mound-voice-input';
import { StreamingAssistantReply } from '@/src/components/ui/streaming-chat';
import { useAppState } from '@/src/features/store/AppStateContext';
import { CivicApiError, civicApi } from '@/src/lib/api/civicApi';
import { useI18n } from '@/src/lib/i18n';
import {
  CHAT_ATTACHMENT_ACCEPT,
  isImageAttachmentFile,
  isSupportedChatFile,
  prepareChatAttachment,
} from '@/src/lib/media/prepareChatImage';
import { useVoiceInput, useVoiceSpeaker } from '@/src/lib/voice/voiceClient';
import { formatAssistantReplyMarkdown, stripMarkdown } from '@/src/lib/markdown/parseMarkdown';
import { findService, serviceRegistry, supportedServices } from '@/src/data/services/registry';
import { filterServices } from '@/src/lib/services/search';
import type { ChatImageAttachment, ChatMessage, GovernmentService, SupportedLanguage } from '@/src/types';

const FEATURED_SERVICES = new Set([
  'passport-renewal', 'nic-replacement', 'marriage-registration', 'death-certificate-copy',
  'driving-licence-renewal', 'grama-niladhari-residence',
]);
const SUGGESTED_SERVICES = [
  ...serviceRegistry.filter(({ service }) => FEATURED_SERVICES.has(service.id)),
  ...serviceRegistry.filter(({ service }) => !FEATURED_SERVICES.has(service.id)),
];

const PRE_STREAM_ACTIVITIES: AgentActivity[] = [
  'tool-call',
  'tool-result',
  'reasoning',
];
const STEP_INTERVAL_MS = 520;
const MIN_PRE_STREAM_MS = (PRE_STREAM_ACTIVITIES.length + 1) * STEP_INTERVAL_MS;

const DEFAULT_THOUGHTS = [
  'Matching question against reviewed Sri Lankan service guides',
  'Retrieving official department requirements and sources',
  'Verifying grounded claims and readiness checklists',
];

function buildMessageSegments(msg: ChatMessage) {
  const markdown = formatAssistantReplyMarkdown(msg);
  return markdown ? [{ text: markdown }] : [];
}

function buildSpokenText(msg: ChatMessage, segments: { text: string }[]): string {
  const parts = segments.map((seg) => stripMarkdown(seg.text)).filter(Boolean);
  if (parts.length > 0) return parts.join('. ');
  return msg.structuredCard?.title?.trim() ?? '';
}

export default function AssistantPage() {
  const { t, language } = useI18n();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const {
    conversations,
    createConversation,
    resetConversation,
    createOrGetSessionForService,
    sendChatMessage,
    recordLiveIntroMessage,
    recordLiveScanTurn,
    deleteConversation,
    recordScreenshotTurn,
    setConversationService,
  } = useAppState();
  /** Chat type before the first message creates the conversation. */
  const [draftType, setDraftType] = useState<string | undefined>(undefined);
  const [recentOpen, setRecentOpen] = useState(false);

  const [activeConvId, setActiveConvId] = useState<string>('');
  const [inputText, setInputText] = useState('');
  const [showAllSuggestions, setShowAllSuggestions] = useState(false);
  const [chatStatus, setChatStatus] = useState<'ready' | 'submitted' | 'streaming' | 'error'>('ready');
  const [activity, setActivity] = useState<AgentActivity | undefined>(undefined);
  const [hasAnswered, setHasAnswered] = useState(false);
  const [pendingPrompt, setPendingPrompt] = useState<{
    convId: string;
    text: string;
    previewUrl?: string;
    fileName?: string;
    hideDefaultPrompt?: boolean;
  } | null>(null);
  const [holdingMsgId, setHoldingMsgId] = useState<string | null>(null);
  const [streamingMsgId, setStreamingMsgId] = useState<string | null>(null);
  const [streamStopped, setStreamStopped] = useState(false);
  const [thoughtDurations, setThoughtDurations] = useState<Record<string, number>>({});
  const [autoReply, setAutoReply] = useState(false);
  const [voiceInputAiConfigured, setVoiceInputAiConfigured] = useState<boolean | null>(null);
  const [ttsAiConfigured, setTtsAiConfigured] = useState<boolean | null>(null);
  const [recentVoiceBurst, setRecentVoiceBurst] = useState<{
    text: string;
    language: SupportedLanguage;
  } | null>(null);
  const [voiceBaseWordCount, setVoiceBaseWordCount] = useState(0);
  const [sendError, setSendError] = useState('');
  const [fallbackMatches, setFallbackMatches] = useState<GovernmentService[]>([]);
  const [imageError, setImageError] = useState('');
  const [cameraOpen, setCameraOpen] = useState(false);
  const [liveScanOpen, setLiveScanOpen] = useState(false);
  const [liveInitialIntro, setLiveInitialIntro] = useState<{
    id: string;
    text: string;
    durationMs?: number;
  } | null>(null);
  const liveConvIdRef = useRef<string | null>(null);
  const uncommittedLiveScanRef = useRef<ChatImageAttachment | null>(null);
  const sentLiveScanUrlsRef = useRef<Set<string>>(new Set());
  const [stagedImage, setStagedImage] = useState<{
    id: string;
    fileName: string;
    attachmentKind: 'image' | 'document';
    previewUrl?: string;
    status: 'processing' | 'ready' | 'error';
    attachment?: ChatImageAttachment;
    error?: string;
    /** The picture itself, so a form screenshot can also get a filled sample. */
    file?: File;
  } | null>(null);
  const chatContainerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement | null>(null);
  const voiceBaseTextRef = useRef('');
  const voiceBurstTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const stepTimersRef = useRef<ReturnType<typeof setTimeout>[]>([]);
  const imageAbortRef = useRef<AbortController | null>(null);
  const stagedImagePromiseRef = useRef<{ id: string; promise: Promise<ChatImageAttachment> } | null>(null);
  const turnSeqRef = useRef(0);

  const clearVoiceBurst = () => {
    if (voiceBurstTimerRef.current) {
      clearTimeout(voiceBurstTimerRef.current);
      voiceBurstTimerRef.current = null;
    }
    setRecentVoiceBurst(null);
  };

  useEffect(() => clearVoiceBurst, []);

  useEffect(() => {
    let active = true;
    civicApi
      .health()
      .then((health) => {
        if (!active) return;
        setVoiceInputAiConfigured(health.aiFeatures?.voiceInput ?? health.aiConfigured);
        setTtsAiConfigured(health.aiFeatures?.tts ?? health.aiConfigured);
      })
      .catch(() => {
        if (!active) return;
        setVoiceInputAiConfigured(null);
        setTtsAiConfigured(null);
      });
    return () => {
      active = false;
    };
  }, []);

  const voiceInput = useVoiceInput({
    language,
    autoDetectLanguage: autoReply,
    aiConfigured: voiceInputAiConfigured,
    onTranscript: (transcript, detectedLanguage, meta) => {
      const combined = [voiceBaseTextRef.current, transcript].filter(Boolean).join(' ');
      setSendError('');
      if (meta?.matchesLivePreview) {
        setInputText((prev) => (prev === combined ? prev : combined));
        clearVoiceBurst();
        setVoiceBaseWordCount(0);
        window.requestAnimationFrame(() => inputRef.current?.focus());
        return;
      }
      setInputText(combined);
      clearVoiceBurst();
      setRecentVoiceBurst({ text: combined, language: detectedLanguage ?? language });
      const newWordCount = transcript.trim().split(/\s+/).filter(Boolean).length;
      const holdMs = Math.min(2800, 1100 + newWordCount * 60);
      voiceBurstTimerRef.current = setTimeout(() => {
        setRecentVoiceBurst(null);
        setVoiceBaseWordCount(0);
        voiceBurstTimerRef.current = null;
      }, holdMs);
      window.requestAnimationFrame(() => inputRef.current?.focus());
    },
    messages: {
      unsupported: t('assistant.voiceUnsupported'),
      permissionDenied: t('assistant.voicePermissionDenied'),
      noSpeech: t('assistant.voiceNoSpeech'),
      failed: t('assistant.voiceFailed'),
    },
  });

  const voiceSpeaker = useVoiceSpeaker({
    aiConfigured: ttsAiConfigured,
    messages: {
      ttsUnavailable: t('assistant.ttsUnavailable'),
      sinhalaVoiceMissing: t('assistant.sinhalaVoiceMissing'),
      playbackFailed: t('assistant.playbackFailed'),
    },
  });

  // Preload CivicAI intro & goodbye audio in idle time so starting and ending Live plays immediately without lag.
  useEffect(() => {
    if (ttsAiConfigured === null) return;
    const intro = t('assistant.livePersonaIntro');
    const goodbye = t('assistant.livePersonaGoodbye');
    const win = window as Window & {
      requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
      cancelIdleCallback?: (id: number) => void;
    };
    const run = () => {
      voiceSpeaker.preloadSpeak(intro, language, 'Kore');
      voiceSpeaker.preloadSpeak(goodbye, language, 'Kore');
    };
    if (typeof win.requestIdleCallback === 'function') {
      const id = win.requestIdleCallback(run, { timeout: 1200 });
      return () => win.cancelIdleCallback?.(id);
    }
    const timer = window.setTimeout(run, 350);
    return () => window.clearTimeout(timer);
  }, [language, t, ttsAiConfigured, voiceSpeaker.preloadSpeak]);

  // Mirror real-time voice words directly into the single text box while recording.
  useEffect(() => {
    if (voiceInput.status !== 'recording') return;
    if (!voiceInput.interimTranscript) return;
    setInputText(
      [voiceBaseTextRef.current, voiceInput.interimTranscript].filter(Boolean).join(' ')
    );
  }, [voiceInput.interimTranscript, voiceInput.status]);

  const sending = chatStatus === 'submitted' || chatStatus === 'streaming';

  const activeConversation = conversations.find((c) => c.id === activeConvId);
  /** The chat's type: a service (passport, NIC…) or undefined for a general chat. Set by a picture, the question, or the person. */
  const chatType = activeConversation ? activeConversation.serviceId : draftType;
  const setChatType = (serviceId: string | undefined) => {
    if (activeConversation) setConversationService(activeConversation.id, serviceId);
    else setDraftType(serviceId);
  };
  const setChatTypeRef = useRef(setChatType);
  setChatTypeRef.current = setChatType;

  const clearStepTimers = () => {
    for (const timer of stepTimersRef.current) {
      clearTimeout(timer);
    }
    stepTimersRef.current = [];
  };

  useEffect(() => clearStepTimers, []);

  useEffect(() => () => {
    imageAbortRef.current?.abort();
  }, []);

  const clearStagedImage = (revokePreview = true) => {
    imageAbortRef.current?.abort();
    imageAbortRef.current = null;
    stagedImagePromiseRef.current = null;
    setImageError('');
    setStagedImage((prev) => {
      if (revokePreview && prev?.previewUrl) URL.revokeObjectURL(prev.previewUrl);
      return null;
    });
  };

  const handleImageSelect = (file: File) => {
    if (sending) return;
    if (!isSupportedChatFile(file)) {
      setImageError('Choose a JPEG, PNG, WebP, PDF, DOCX, TXT, or CSV file.');
      return;
    }

    imageAbortRef.current?.abort();
    const controller = new AbortController();
    imageAbortRef.current = controller;
    const uploadId = crypto.randomUUID();
    const attachmentKind: 'image' | 'document' = isImageAttachmentFile(file) ? 'image' : 'document';
    const previewUrl = attachmentKind === 'image' ? URL.createObjectURL(file) : undefined;
    const startedAt = performance.now();

    setImageError('');
    setSendError('');
    setStagedImage((prev) => {
      if (prev?.previewUrl) URL.revokeObjectURL(prev.previewUrl);
      return {
        id: uploadId,
        fileName: file.name,
        attachmentKind,
        previewUrl,
        status: 'processing',
        file: attachmentKind === 'image' ? file : undefined,
      };
    });
    window.requestAnimationFrame(() => inputRef.current?.focus());

    const promise = (async (): Promise<ChatImageAttachment> => {
      const { blob } = await prepareChatAttachment(file);
      const context = await civicApi.analyzeChatAttachment(
        blob,
        file.name,
        autoReply ? undefined : language,
        controller.signal
      );
      const extractionMs = Math.max(1, Math.round(performance.now() - startedAt));
      return {
        fileName: file.name,
        previewUrl,
        context,
        extractionMs,
      };
    })();

    stagedImagePromiseRef.current = { id: uploadId, promise };

    void promise.then(
      (attachment) => {
        if (controller.signal.aborted) return;
        setStagedImage((prev) => (prev?.id === uploadId ? { ...prev, status: 'ready', attachment } : prev));
        // A picture of a passport, NIC, form… sets the chat's type to that service.
        if (attachment.context.detectedServiceId) setChatTypeRef.current(attachment.context.detectedServiceId);
        if (imageAbortRef.current === controller) imageAbortRef.current = null;
      },
      (error) => {
        if (controller.signal.aborted) return;
        if (error instanceof Error && error.name === 'AbortError') return;
        const message = error instanceof Error ? error.message : 'Could not process the uploaded file.';
        setStagedImage((prev) => (prev?.id === uploadId ? { ...prev, status: 'error', error: message } : prev));
        setImageError(message);
        if (imageAbortRef.current === controller) imageAbortRef.current = null;
      }
    );
  };

  // Arriving from Home or the floating button: `?q=` sends that question once, `?live=1` opens Live mode.
  const entryHandled = useRef(false);
  useEffect(() => {
    if (entryHandled.current) return;
    const q = searchParams.get('q')?.trim();
    const live = searchParams.get('live') === '1';
    if (!q && !live) return;
    entryHandled.current = true;
    navigate('/assistant', { replace: true });
    window.setTimeout(() => {
      if (live) openLiveScan();
      else if (q) void handleSend(q.slice(0, 1000));
    }, 0);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams]);

  useEffect(() => {
    const requested = findService(searchParams.get('service') ?? undefined);
    if (requested && !activeConversation?.messages.length) {
      setInputText(requested.suggestedQuestion);
    }
  }, [searchParams, activeConversation]);

  const showPendingForActive =
    Boolean(pendingPrompt) && pendingPrompt?.convId === activeConversation?.id;

  const scrollChatToBottom = (smooth = false) => {
    const el = chatContainerRef.current;
    if (!el) return;
    el.scrollTo({ top: el.scrollHeight, behavior: smooth ? 'smooth' : 'auto' });
  };

  useEffect(() => {
    scrollChatToBottom(true);
  }, [activeConversation?.messages.length, showPendingForActive]);

  const orbState =
    voiceInput.status === 'recording'
      ? 'listening'
      : voiceInput.status === 'transcribing'
      ? 'thinking'
      : orbStateFor({
          status: chatStatus,
          activity,
          hasDraft: inputText.trim().length > 0 || Boolean(stagedImage),
          hasAnswered,
        });

  const openConversation = (id: string) => {
    if (sending) return;
    resetTurnState();
    setActiveConvId(id);
    setRecentOpen(false);
  };

  const removeConversation = (id: string) => {
    if (sending) return;
    deleteConversation(id);
    if (id === activeConvId) { resetTurnState(); setActiveConvId(''); }
  };

  /**
   * A picture sent with an optional question: if it is a form (a screenshot of a website screen or a paper form),
   * Civic AI says how to fill it and draws a filled sample. Returns false when it isn't a form, so the normal
   * picture chat answers instead.
   */
  const tryFormScreenshot = async (file: File, question: string, previewUrl: string | undefined, fileName: string): Promise<boolean> => {
    let targetId = activeConversation?.id;
    if (!targetId) {
      const created = createConversation(language, draftType);
      targetId = created.id;
      setActiveConvId(created.id);
    }
    const url = previewUrl ?? URL.createObjectURL(file);
    setSendError('');
    setPendingPrompt({ convId: targetId, text: question, previewUrl: url, fileName, hideDefaultPrompt: !question });
    setChatStatus('submitted');
    try {
      const { guide, sampleUrl } = await askAboutScreenshot(file, { language, serviceId: chatType, question: question || undefined });
      const formService = chatType ?? guide.serviceId;
      recordScreenshotTurn(targetId, { question, fileName, previewUrl: url, guide, sampleUrl, language, serviceId: formService });
      if (!chatType && formService) setConversationService(targetId, formService);
      setInputText('');
      setStagedImage(null);
      setChatStatus('ready');
      setHasAnswered(true);
      setPendingPrompt(null);
      return true;
    } catch {
      setPendingPrompt(null);
      setChatStatus('ready');
      return false;
    }
  };

  const handleImageSelectRef = useRef(handleImageSelect);
  handleImageSelectRef.current = handleImageSelect;
  useEffect(() => {
    const onPaste = (e: ClipboardEvent) => {
      const file = imageFromTransfer(e.clipboardData);
      if (!file) return;
      e.preventDefault();
      handleImageSelectRef.current(file);
    };
    const onDragOver = (e: DragEvent) => { if (e.dataTransfer && [...e.dataTransfer.items].some((i) => i.type.startsWith('image/'))) e.preventDefault(); };
    const onDrop = (e: DragEvent) => {
      const file = imageFromTransfer(e.dataTransfer);
      if (!file) return;
      e.preventDefault();
      handleImageSelectRef.current(file);
    };
    window.addEventListener('paste', onPaste);
    window.addEventListener('dragover', onDragOver);
    window.addEventListener('drop', onDrop);
    return () => { window.removeEventListener('paste', onPaste); window.removeEventListener('dragover', onDragOver); window.removeEventListener('drop', onDrop); };
  }, []);

  function resetTurnState() {
    turnSeqRef.current += 1;
    clearStepTimers();
    clearVoiceBurst();
    clearStagedImage(true);
    voiceInput.cancel();
    voiceInput.clearError();
    voiceSpeaker.stop();
    voiceSpeaker.clearError();
    setInputText('');
    setChatStatus('ready');
    setActivity(undefined);
    setHasAnswered(false);
    setPendingPrompt(null);
    setHoldingMsgId(null);
    setStreamingMsgId(null);
    setStreamStopped(false);
    setSendError('');
    setFallbackMatches([]);
  }

  const handleNewConversation = () => {
    turnSeqRef.current += 1;
    clearStepTimers();
    clearVoiceBurst();
    clearStagedImage(true);
    voiceInput.cancel();
    voiceInput.clearError();
    voiceSpeaker.stop();
    voiceSpeaker.clearError();
    const created = createConversation(language);
    setActiveConvId(created.id);
    setDraftType(undefined);
    setInputText('');
    setChatStatus('ready');
    setActivity(undefined);
    setHasAnswered(false);
    setPendingPrompt(null);
    setHoldingMsgId(null);
    setStreamingMsgId(null);
    setStreamStopped(false);
    setSendError('');
    setFallbackMatches([]);
  };

  // Every service now has the guided helper (checklist, how to fill, add & check).
  const handleStartWorkflow = (serviceId: string) => navigate(`/helper/${serviceId}`);

  const handleStop = () => {
    if (pendingPrompt) {
      turnSeqRef.current += 1;
      clearStepTimers();
      setHoldingMsgId(null);
      setPendingPrompt(null);
      setChatStatus('ready');
      setActivity(undefined);
      return;
    }
    if (streamingMsgId) {
      setStreamStopped(true);
      return;
    }
    setChatStatus('ready');
    setActivity(undefined);
  };

  const handleSend = async (promptOverride?: string) => {
    const stagedForTurn = !promptOverride ? stagedImage : null;
    const rawText = (promptOverride ?? inputText).trim();
    if (stagedForTurn?.file && !sending) {
      if (await tryFormScreenshot(stagedForTurn.file, rawText, stagedForTurn.previewUrl, stagedForTurn.fileName || 'screenshot.png')) return;
    }
    const hideDefaultPrompt = !rawText && Boolean(stagedForTurn);
    const text = rawText || (stagedForTurn ? t('assistant.imageReadyPrompt') : '');
    if (!text || sending) return;

    clearVoiceBurst();
    voiceInput.cancel();
    voiceInput.clearError();
    voiceSpeaker.stop();
    voiceSpeaker.clearError();

    let targetId = activeConversation?.id;
    if (!targetId) {
      const created = createConversation(language, draftType);
      targetId = created.id;
      setActiveConvId(created.id);
    }

    const turnId = ++turnSeqRef.current;
    clearStepTimers();
    setChatStatus('submitted');
    setActivity(undefined);
    setHasAnswered(false);
    setHoldingMsgId(null);
    setStreamingMsgId(null);
    setStreamStopped(false);
    setPendingPrompt({
      convId: targetId,
      text,
      previewUrl: stagedForTurn?.previewUrl,
      fileName: stagedForTurn?.fileName,
      hideDefaultPrompt,
    });
    setInputText('');
    if (stagedForTurn) {
      setStagedImage(null);
      setImageError('');
    }
    setSendError('');
    setFallbackMatches([]);

    const reducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const stepMs = reducedMotion ? 0 : STEP_INTERVAL_MS;
    const startedAt = performance.now();

    if (stepMs > 0) {
      PRE_STREAM_ACTIVITIES.forEach((nextActivity, index) => {
        const timer = setTimeout(() => {
          if (turnSeqRef.current !== turnId) return;
          setChatStatus('streaming');
          setActivity(nextActivity);
        }, (index + 1) * stepMs);
        stepTimersRef.current.push(timer);
      });
    }

    try {
      let resolvedAttachment: ChatImageAttachment | undefined;
      if (stagedForTurn) {
        if (stagedForTurn.status === 'ready' && stagedForTurn.attachment) {
          resolvedAttachment = stagedForTurn.attachment;
        } else if (stagedImagePromiseRef.current?.id === stagedForTurn.id) {
          resolvedAttachment = await stagedImagePromiseRef.current.promise;
        } else if (stagedForTurn.status === 'error') {
          throw new Error(stagedForTurn.error || 'Could not process the uploaded image.');
        }
        if (turnSeqRef.current !== turnId) return;
      }

      const assistant = await sendChatMessage(
        targetId,
        text,
        autoReply ? undefined : language,
        resolvedAttachment,
        hideDefaultPrompt
      );
      if (turnSeqRef.current !== turnId) return;

      const remainingMs = reducedMotion
        ? 0
        : Math.max(0, MIN_PRE_STREAM_MS - (performance.now() - startedAt));
      if (remainingMs > 0) {
        setHoldingMsgId(assistant.id);
        await new Promise<void>((resolve) => {
          const doneTimer = setTimeout(resolve, remainingMs);
          stepTimersRef.current.push(doneTimer);
        });
      }
      if (turnSeqRef.current !== turnId) return;

      clearStepTimers();
      const elapsedSec = Math.max(1, Math.round((performance.now() - startedAt) / 1000));
      setThoughtDurations((prev) => ({ ...prev, [assistant.id]: elapsedSec }));
      setHoldingMsgId(null);
      setPendingPrompt(null);

      if (reducedMotion) {
        setChatStatus('ready');
        setHasAnswered(true);
        setActivity(assistant.structuredCard?.type === 'clarification' ? 'question' : undefined);
      } else {
        setStreamingMsgId(assistant.id);
        setStreamStopped(false);
        setChatStatus('streaming');
        setActivity('text');
      }
    } catch (error) {
      if (turnSeqRef.current !== turnId) return;
      clearStepTimers();
      setHoldingMsgId(null);
      setPendingPrompt(null);
      setStreamingMsgId(null);
      setChatStatus('error');
      setActivity(undefined);
      setHasAnswered(false);
      const message = error instanceof Error ? error.message : 'The assistant could not respond.';
      const canFallback = !(error instanceof CivicApiError && error.code === 'ORIGIN_DENIED');
      if (canFallback) {
        setFallbackMatches(filterServices(supportedServices, text));
      }
      setSendError(
        error instanceof CivicApiError && error.code === 'ORIGIN_DENIED'
          ? message
          : `${message} Send the question again to retry.`
      );
      setInputText(rawText);
      if (stagedForTurn) setStagedImage(stagedForTurn);
    }
  };

  const ensureLiveConversationId = (): string => {
    if (liveConvIdRef.current) return liveConvIdRef.current;
    if (activeConversation?.id) {
      liveConvIdRef.current = activeConversation.id;
      return activeConversation.id;
    }
    const created = createConversation(language);
    liveConvIdRef.current = created.id;
    setActiveConvId(created.id);
    return created.id;
  };

  const openLiveScan = () => {
    clearVoiceBurst();
    voiceInput.cancel();
    voiceInput.clearError();
    voiceSpeaker.stop();
    voiceSpeaker.clearError();
    // Unlock mobile Web Audio + persistent HTMLAudioElement synchronously inside the user's tap gesture
    voiceSpeaker.unlockAudio();

    liveConvIdRef.current = activeConversation?.id ?? null;
    uncommittedLiveScanRef.current = null;

    const introText = t('assistant.livePersonaIntro');
    const introMsg = handleLiveStartIntro(introText);
    setLiveInitialIntro(null);
    setLiveScanOpen(true);

    void voiceSpeaker.speakLiveTurn({
      messageId: introMsg.id,
      fullSpokenText: introText,
      language,
      voice: 'Kore',
      onAudioStart: (durationMs) => {
        setLiveInitialIntro({ id: introMsg.id, text: introText, durationMs });
      },
    });
  };

  const closeLiveScan = () => {
    setLiveScanOpen(false);
    const pendingScan = uncommittedLiveScanRef.current;
    uncommittedLiveScanRef.current = null;
    if (pendingScan) {
      const targetId = ensureLiveConversationId();
      const previewKey = pendingScan.previewUrl ?? '';
      if (!previewKey || !sentLiveScanUrlsRef.current.has(previewKey)) {
        if (previewKey) sentLiveScanUrlsRef.current.add(previewKey);
        const greeting =
          (pendingScan.context.spokenGreeting || pendingScan.context.summary).trim();
        const msg = recordLiveScanTurn(targetId, pendingScan, greeting, language);
        const secs = Math.max(1, Math.round((pendingScan.extractionMs ?? 1000) / 1000));
        setThoughtDurations((prev) => ({ ...prev, [msg.id]: secs }));
        setHasAnswered(true);
      }
    }
    liveConvIdRef.current = null;
    window.requestAnimationFrame(() => scrollChatToBottom(true));
  };

  const handleLiveStartIntro = (introText: string): ChatMessage => {
    const targetId = ensureLiveConversationId();
    const msg = recordLiveIntroMessage(targetId, introText, language);
    setThoughtDurations((prev) => ({ ...prev, [msg.id]: 1 }));
    setHasAnswered(true);
    return msg;
  };

  const handleLiveDocumentScanned = (attachment: ChatImageAttachment): void => {
    uncommittedLiveScanRef.current = attachment;
  };

  const handleAskLiveQuestion = async (
    transcript: string,
    attachment?: ChatImageAttachment
  ): Promise<LiveTurnResult | null> => {
    const cleaned = transcript.trim();
    if (!cleaned) return null;

    const targetId = ensureLiveConversationId();

    const previewKey = attachment?.previewUrl ?? '';
    const isNewAttachment =
      Boolean(attachment) && (!previewKey || !sentLiveScanUrlsRef.current.has(previewKey));

    if (isNewAttachment && previewKey) {
      sentLiveScanUrlsRef.current.add(previewKey);
    }
    if (attachment && uncommittedLiveScanRef.current?.previewUrl === attachment.previewUrl) {
      uncommittedLiveScanRef.current = null;
    }

    const startedAt = performance.now();
    const assistant = await sendChatMessage(
      targetId,
      cleaned,
      autoReply ? undefined : language,
      isNewAttachment ? attachment : undefined,
      false,
      'live'
    );
    const secs = Math.max(1, Math.round((performance.now() - startedAt) / 1000));
    setThoughtDurations((prev) => ({ ...prev, [assistant.id]: secs }));

    const conversationalLead = stripMarkdown(assistant.content ?? '').trim();
    const fallbackBody =
      stripMarkdown(formatAssistantReplyMarkdown(assistant)) ||
      assistant.structuredCard?.title ||
      assistant.content;
    const replyText = conversationalLead || fallbackBody;
    const spokenText = conversationalLead || buildSpokenText(assistant, buildMessageSegments(assistant));

    setHasAnswered(true);
    setChatStatus('ready');
    return {
      replyText,
      spokenText,
      language: assistant.language,
      messageId: assistant.id,
      liveAudio: assistant.liveAudio,
    };
  };

  const hasMessages = Boolean(activeConversation && activeConversation.messages.length > 0);

  return (
    <WorkspaceShell
      flush
      title={t('assistant.title')}
      breadcrumbs={[{ label: t('nav.home'), to: '/' }, { label: t('nav.assistant') }]}
      actions={
        <div className="flex flex-wrap items-center gap-2">
          {hasMessages && activeConversation && (
            <Button
              size="sm"
              variant="ghost"
              disabled={sending}
              onClick={() => {
                turnSeqRef.current += 1;
                clearStepTimers();
                clearVoiceBurst();
                clearStagedImage(true);
                voiceInput.cancel();
                voiceInput.clearError();
                voiceSpeaker.stop();
                voiceSpeaker.clearError();
                resetConversation(activeConversation.id);
                setChatStatus('ready');
                setActivity(undefined);
                setHasAnswered(false);
                setHoldingMsgId(null);
                setPendingPrompt(null);
                setStreamingMsgId(null);
                setStreamStopped(false);
                setSendError('');
                setFallbackMatches([]);
              }}
            >
              <RotateCcw className="h-4 w-4" aria-hidden="true" />
              Reset chat
            </Button>
          )}
          <Button size="sm" variant="ghost" onClick={() => setRecentOpen(true)} className="lg:hidden">
            <History className="h-4 w-4" aria-hidden="true" />
            {t('recent.title')}
          </Button>
          <Button
            size="sm"
            variant="ghost"
            disabled={sending}
            onClick={handleNewConversation}
            className="bg-neutral-100 hover:bg-neutral-200/70 dark:bg-neutral-800 dark:hover:bg-neutral-700"
          >
            <MessageSquarePlus className="h-4 w-4" aria-hidden="true" />
            {t('assistant.newChat')}
          </Button>
        </div>
      }
    >
      <Sheet open={recentOpen} onClose={() => setRecentOpen(false)} title={t('recent.title')}>
        <RecentChats conversations={conversations} activeId={activeConversation?.id} onOpen={openConversation} onDelete={removeConversation} disabled={sending} />
      </Sheet>
      <div className="flex flex-1 min-h-0 w-full">
        <aside aria-label={t('recent.title')} className="hidden w-64 shrink-0 flex-col border-r border-line lg:flex">
          <p className="flex items-center gap-2 px-4 pt-5 pb-2 text-xs font-semibold uppercase tracking-wide text-ink-soft"><History className="size-3.5" aria-hidden />{t('recent.title')}</p>
          <div className="min-h-0 flex-1 overflow-y-auto px-2 pb-4">
            <RecentChats conversations={conversations} activeId={activeConversation?.id} onOpen={openConversation} onDelete={removeConversation} disabled={sending} />
          </div>
        </aside>
      <div className="flex flex-1 min-h-0 min-w-0 flex-col">
        {/* Active Chat Area */}
        <section className="flex min-h-0 min-w-0 flex-1 flex-col">
          <div className="border-b border-line px-4 py-2.5 sm:px-8">
            <div className="mx-auto flex w-full max-w-4xl items-center gap-3">
              <ChatTypePicker value={chatType} onChange={setChatType} disabled={sending} />
              <p className="hidden min-w-0 truncate text-xs text-ink-soft sm:block">{t('chatType.why')}</p>
            </div>
          </div>
          <div ref={chatContainerRef} className="flex-1 min-h-0 overflow-y-auto px-4 py-6 sm:px-8">
            <div className="mx-auto flex min-h-full w-full max-w-4xl flex-col space-y-5">
            {!hasMessages && !showPendingForActive ? (
              <div className="my-auto flex flex-col items-center justify-center py-12 text-center">
                <AiOrb decorative size="lg" state={orbState} className="mb-3" />
                <h2 className="font-display text-xl font-semibold text-neutral-900 dark:text-white">
                  Ask about any Sri Lankan citizen service
                </h2>
                <p className="mt-1.5 max-w-md text-sm text-neutral-600 dark:text-neutral-400">
                  Start by asking a question or picking a topic below to receive tailored checklists and readiness steps.
                </p>
                <p className="mt-3 rounded-xl bg-primary-tint px-3 py-2 text-xs text-primary">{t('shot.hint')}</p>
                <div className="mt-5">
                  <Button
                    type="button"
                    size="default"
                    disabled={sending}
                    onClick={openLiveScan}
                    className="gap-2 rounded-full bg-brand-700 px-5 py-2.5 font-display text-sm font-semibold text-white shadow-sm ring-1 ring-brand-800/20 transition-transform hover:scale-[1.02] hover:bg-brand-800 dark:bg-brand-600 dark:hover:bg-brand-500"
                  >
                    <span className="h-2 w-2 animate-pulse rounded-full bg-sand motion-reduce:animate-none" aria-hidden="true" />
                    <ScanLine className="h-4 w-4" aria-hidden="true" />
                    <span>{t('assistant.liveStart')}</span>
                  </Button>
                </div>
                <div className="mt-6 flex max-w-2xl flex-wrap justify-center gap-2">
                  {SUGGESTED_SERVICES.slice(0, showAllSuggestions ? undefined : FEATURED_SERVICES.size).map(({ service, suggestedQuestion }) => (
                    <Button
                      key={service.id}
                      size="sm"
                      variant="ghost"
                      onClick={() => void handleSend(suggestedQuestion)}
                      className="h-auto whitespace-normal rounded-full bg-sand/75 px-3.5 py-2 text-left text-neutral-800 hover:bg-sand dark:bg-neutral-800 dark:text-neutral-100 dark:hover:bg-neutral-700"
                    >
                      {suggestedQuestion}
                    </Button>
                  ))}
                </div>
                <Button
                  variant="ghost"
                  size="sm"
                  className="mt-2 text-brand-700 dark:text-brand-400"
                  aria-expanded={showAllSuggestions}
                  onClick={() => setShowAllSuggestions((visible) => !visible)}
                >
                  {t(showAllSuggestions ? 'assistant.fewerTopics' : 'assistant.moreTopics')}
                </Button>
              </div>
            ) : (
              <>
                {activeConversation?.messages
                  .filter((msg) => msg.id !== holdingMsgId)
                  .map((msg) => {
                  if (msg.role === 'user') {
                    return (
                      <div key={msg.id} className="flex flex-col items-end gap-2">
                        <div className="w-fit max-w-full rounded-xl bg-brand-700 px-4 py-3 text-sm leading-relaxed text-white [overflow-wrap:anywhere] sm:max-w-2xl dark:bg-brand-600">
                          {msg.attachedImage?.previewUrl ? (
                            <img
                              src={msg.attachedImage.previewUrl}
                              alt={msg.attachedImage.fileName}
                              onClick={() => openImage(msg.attachedImage!.previewUrl!, msg.attachedImage!.fileName)}
                              className="max-h-48 max-w-full cursor-zoom-in rounded-lg object-contain"
                            />
                          ) : msg.attachedImage ? (
                            <div className="inline-flex max-w-full items-center gap-2 rounded-lg bg-white/15 px-2.5 py-1.5 text-xs text-white">
                              <FileText className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                              <span className="truncate">{msg.attachedImage.fileName}</span>
                            </div>
                          ) : null}
                          {!msg.attachedImage?.hideDefaultPrompt && (
                            <p className={msg.attachedImage ? 'mt-2' : undefined}>{msg.content}</p>
                          )}
                        </div>
                      </div>
                    );
                  }

                  if (msg.screenshot) {
                    return (
                      <div key={msg.id} className="w-full max-w-2xl rounded-2xl bg-white p-4 dark:bg-neutral-900">
                        {msg.screenshot.sampleUrl ? (
                          <ScreenshotAnswer result={{ guide: msg.screenshot.guide, sampleUrl: msg.screenshot.sampleUrl }} serviceId={msg.detectedServiceId ?? activeConversation?.serviceId} />
                        ) : (
                          <div className="space-y-2 text-sm">
                            <p className="font-semibold">{msg.screenshot.guide.title}</p>
                            {msg.screenshot.guide.summary && <p>{msg.screenshot.guide.summary}</p>}
                            <ol className="list-decimal space-y-1 pl-5">{msg.screenshot.guide.steps.map((step, i) => <li key={i}>{step}</li>)}</ol>
                            <p className="text-xs text-ink-soft">{t('shot.sampleGone')}</p>
                          </div>
                        )}
                      </div>
                    );
                  }

                  const secs = thoughtDurations[msg.id] ?? 2;
                  const segments = buildMessageSegments(msg);
                  // The service this answer is about: offer its step-by-step helper at the top and the end.
                  const helperId = msg.detectedServiceId ?? msg.structuredCard?.serviceId;
                  const structuredNode = msg.structuredCard ? (
                    <div className="w-full max-w-2xl rounded-2xl bg-white p-4 dark:bg-neutral-900">
                      <p className="font-display text-sm font-semibold text-neutral-900 dark:text-white">
                        {msg.structuredCard.title}
                      </p>
                      {msg.structuredCard.subtitle && (
                        <p className="mt-0.5 text-xs text-neutral-500 dark:text-neutral-400">
                          {msg.structuredCard.subtitle}
                        </p>
                      )}

                      {msg.structuredCard.items && msg.structuredCard.items.length > 0 && (
                        <ul className="mt-3 space-y-2 pt-2">
                          {msg.structuredCard.items.map((item) => (
                            <li key={item.label} className="flex items-start gap-2 text-xs">
                              <CheckCircle2
                                className="mt-0.5 h-3.5 w-3.5 shrink-0 text-brand-700 dark:text-brand-400"
                                aria-hidden="true"
                              />
                              <div>
                                <span className="font-medium text-neutral-900 dark:text-neutral-100">
                                  {item.label}
                                </span>
                                {item.detail && (
                                  <span className="block text-neutral-500 dark:text-neutral-400">
                                    {item.detail}
                                  </span>
                                )}
                              </div>
                            </li>
                          ))}
                        </ul>
                      )}

                      {msg.structuredCard.followUpOptions && (
                        <div className="mt-3 flex flex-wrap gap-2">
                          {msg.structuredCard.followUpOptions.map((opt) => (
                            <Button
                              key={opt.label}
                              size="sm"
                              variant="ghost"
                              disabled={sending}
                              onClick={() => void handleSend(opt.prompt)}
                              className="h-auto max-w-full whitespace-normal bg-neutral-100 text-left text-neutral-800 hover:bg-brand-50 hover:text-brand-800 [overflow-wrap:anywhere] dark:bg-neutral-800 dark:text-neutral-100 dark:hover:bg-neutral-700"
                            >
                              {opt.label}
                            </Button>
                          ))}
                        </div>
                      )}

                      {msg.structuredCard.primaryAction && !(helperId && msg.structuredCard.primaryAction.route === `/helper/${helperId}`) && (
                        <div className="mt-3 flex flex-wrap gap-2 pt-2">
                          <Link to={msg.structuredCard.primaryAction.route}>
                            <Button size="sm" variant="default">
                              {msg.structuredCard.primaryAction.label}
                              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                            </Button>
                          </Link>
                          {msg.structuredCard.serviceId && findService(msg.structuredCard.serviceId) && !msg.structuredCard.primaryAction?.route.startsWith('/helper/') && (
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() => handleStartWorkflow(msg.structuredCard!.serviceId!)}
                              className="bg-neutral-100 text-neutral-800 hover:bg-neutral-200/70 dark:bg-neutral-800 dark:text-neutral-100 dark:hover:bg-neutral-700"
                            >
                              <FileCheck2 className="h-3.5 w-3.5" aria-hidden="true" />
                              Start preparation workflow
                            </Button>
                          )}
                        </div>
                      )}
                    </div>
                  ) : null;

                  return (
                    <div key={msg.id} className="flex flex-col gap-3">
                    {helperId && findService(helperId) && <div className="w-full max-w-2xl text-sm"><HelperOffer serviceId={helperId} variant="card" /></div>}
                    <StreamingAssistantReply
                      segments={segments}
                      sources={msg.sources}
                      thoughts={msg.thoughts && msg.thoughts.length > 0 ? msg.thoughts : DEFAULT_THOUGHTS}
                      thoughtDurationLabel={`Thought for ${secs} ${secs === 1 ? 'second' : 'seconds'}`}
                      animate={msg.id === streamingMsgId}
                      stopped={msg.id === streamingMsgId && streamStopped}
                      onProgress={() => scrollChatToBottom(false)}
                      onComplete={() => {
                        if (msg.id === streamingMsgId) {
                          setStreamingMsgId(null);
                          setStreamStopped(false);
                          setChatStatus('ready');
                          setHasAnswered(true);
                          setActivity(
                            msg.structuredCard?.type === 'clarification' ? 'question' : undefined
                          );
                          window.requestAnimationFrame(() => scrollChatToBottom(true));
                        }
                      }}
                      translatedNotice={
                        msg.claims && msg.language !== 'en'
                          ? t('workflow.translatedReply')
                          : undefined
                      }
                      sourcesTitle={t('assistant.sourcesLabel')}
                      extraContent={
                        <>
                          {structuredNode}
                          {helperId && msg.id !== streamingMsgId && <div className="mt-3 w-full max-w-2xl"><HelperOffer serviceId={helperId} variant="button" /></div>}
                        </>
                      }
                      messageLanguage={msg.language}
                      speakState={
                        voiceSpeaker.activeMessageId === msg.id ? voiceSpeaker.state : 'idle'
                      }
                      onToggleSpeak={
                        buildSpokenText(msg, segments)
                          ? () =>
                              void voiceSpeaker.toggleSpeak(
                                msg.id,
                                buildSpokenText(msg, segments),
                                msg.language
                              )
                          : undefined
                      }
                      speakLabels={{
                        listen: t('assistant.speakReply'),
                        loading: t('assistant.speakLoading'),
                        stop: t('assistant.speakStop'),
                      }}
                    />
                    </div>
                  );
                })}

                {showPendingForActive && pendingPrompt && (
                  <>
                    <div className="flex flex-col items-end gap-2">
                      <div className="w-fit max-w-full rounded-xl bg-brand-700 px-4 py-3 text-sm leading-relaxed text-white [overflow-wrap:anywhere] sm:max-w-2xl dark:bg-brand-600">
                        {pendingPrompt.previewUrl ? (
                          <img
                            src={pendingPrompt.previewUrl}
                            alt={pendingPrompt.fileName ?? 'Uploaded image'}
                            onClick={() => openImage(pendingPrompt.previewUrl!, pendingPrompt.fileName ?? '')}
                            className="max-h-48 max-w-full cursor-zoom-in rounded-lg object-contain"
                          />
                        ) : pendingPrompt.fileName ? (
                          <div className="inline-flex max-w-full items-center gap-2 rounded-lg bg-white/15 px-2.5 py-1.5 text-xs text-white">
                            <FileText className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                            <span className="truncate">{pendingPrompt.fileName}</span>
                          </div>
                        ) : null}
                        {!pendingPrompt.hideDefaultPrompt && (
                          <p className={pendingPrompt.previewUrl || pendingPrompt.fileName ? 'mt-2' : undefined}>{pendingPrompt.text}</p>
                        )}
                      </div>
                    </div>
                    <div className="flex flex-col items-start">
                      <div
                        role="status"
                        aria-live="polite"
                        className="py-1 text-xs font-medium text-neutral-700 dark:text-neutral-200"
                      >
                        <AiOrbStatus size="md" state={orbState} />
                      </div>
                    </div>
                  </>
                )}
                {!sending && (
                  <div className="flex justify-center pt-3">
                    <Button
                      type="button"
                      size="sm"
                      variant="secondary"
                      onClick={openLiveScan}
                      className="gap-2 rounded-full bg-sand/85 px-4 text-xs font-semibold text-brand-800 ring-1 ring-neutral-300/70 hover:bg-sand dark:bg-neutral-800 dark:text-brand-200 dark:ring-neutral-700 dark:hover:bg-neutral-700"
                    >
                      <ScanLine className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>{t('assistant.liveStart')}</span>
                    </Button>
                  </div>
                )}
              </>
            )}
            </div>
          </div>

          <form
            aria-busy={sending}
            onSubmit={(e) => {
              e.preventDefault();
              void handleSend();
            }}
            className="bg-neutral-50/90 px-4 py-3.5 backdrop-blur-xs sm:px-8 dark:bg-neutral-950/90"
          >
            <div className="mx-auto w-full max-w-4xl">
            <p className="mb-2 text-xs text-neutral-600 dark:text-neutral-400">{t('chatType.privacy')}</p>
            <label className="mb-2 flex items-center gap-2 text-xs">
              <input
                type="checkbox"
                checked={autoReply}
                onChange={(event) => setAutoReply(event.target.checked)}
              />
              {t('workflow.autoReply')}
            </label>
            {sendError && (
              <div
                role="alert"
                className="mb-3 space-y-2 rounded-xl bg-red-50/80 p-3 text-xs text-red-800 dark:bg-red-950/40 dark:text-red-200"
              >
                <p>{sendError}</p>
                {fallbackMatches.length > 0 && (
                  <div className="pt-2 text-neutral-800 dark:text-neutral-200">
                    <p className="font-semibold">Offline verified guide fallback (AI unavailable):</p>
                    <div className="mt-1.5 flex flex-wrap gap-2">
                      {fallbackMatches.map((svc) => (
                        <Button
                          key={svc.id}
                          type="button"
                          size="sm"
                          variant="ghost"
                          onClick={() => handleStartWorkflow(svc.id)}
                          className="bg-white hover:bg-neutral-100 dark:bg-neutral-900 dark:hover:bg-neutral-800"
                        >
                          <FileCheck2 className="h-3.5 w-3.5" aria-hidden="true" />
                          {svc.readinessAvailable === false ? 'View guide' : 'Prepare'} · {language === 'si' ? svc.nameSi : language === 'ta' ? svc.nameTa : svc.name}
                        </Button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}
            {(voiceInput.error || voiceSpeaker.error || imageError) && (
              <div
                role="alert"
                className="mb-3 rounded-xl bg-red-50/80 p-3 text-xs text-red-800 dark:bg-red-950/40 dark:text-red-200"
              >
                <p>{imageError || voiceInput.error || voiceSpeaker.error}</p>
              </div>
            )}
            <GlyphMoundVoiceInput
              variant="glyph"
              value={inputText}
              onChange={(nextValue) => {
                if (voiceInput.status !== 'idle') return;
                setInputText(nextValue);
                if (recentVoiceBurst) {
                  clearVoiceBurst();
                  setVoiceBaseWordCount(0);
                }
                if (chatStatus === 'error') {
                  setChatStatus('ready');
                }
              }}
              onSubmit={() => void handleSend()}
              inputRef={inputRef}
              lockedWordCount={voiceBaseWordCount}
              livePhase={
                voiceInput.status === 'recording'
                  ? 'listening'
                  : voiceInput.status === 'transcribing'
                  ? 'thinking'
                  : recentVoiceBurst
                  ? 'done'
                  : 'idle'
              }
              liveText={
                voiceInput.status !== 'idle'
                  ? [voiceBaseTextRef.current, voiceInput.interimTranscript]
                      .filter(Boolean)
                      .join(' ')
                  : recentVoiceBurst?.text ?? inputText
              }
              audioLevel={voiceInput.audioLevel}
              elapsedSeconds={voiceInput.elapsedSec}
              language={
                voiceInput.status !== 'idle'
                  ? language
                  : recentVoiceBurst?.language ?? language
              }
              inputAriaLabel="Ask AI Assistant"
              placeholder={t('workflow.askService')}
              listeningLabel={t('assistant.voiceRecording')}
              thinkingLabel={t('assistant.voiceTranscribing')}
              startLabel={t('assistant.voiceInputStart')}
              stopLabel={t('assistant.voiceInputStop')}
              sendLabel={t('assistant.send')}
              stopSendLabel="Stop"
              disabled={sending}
              sending={sending}
              voiceSupported={voiceInput.supported}
              onImageSelect={handleImageSelect}
              attachImageLabel={t('assistant.attachImage')}
              onCameraClick={() => setCameraOpen(true)}
              cameraLabel={t('assistant.cameraStart')}
              attachmentAccept={CHAT_ATTACHMENT_ACCEPT}
              attachmentPreview={
                stagedImage ? (
                  stagedImage.previewUrl ? (
                    <div className="relative inline-block">
                      <img
                        src={stagedImage.previewUrl}
                        alt={stagedImage.fileName}
                        onClick={() => openImage(stagedImage.previewUrl!, stagedImage.fileName)}
                        className="h-14 w-14 cursor-zoom-in rounded-xl object-cover ring-1 ring-neutral-200 dark:ring-neutral-700"
                      />
                      <button
                        type="button"
                        aria-label={t('assistant.imageRemove')}
                        onClick={() => clearStagedImage(true)}
                        className="absolute -right-1.5 -top-1.5 grid h-5 w-5 cursor-pointer place-items-center rounded-full bg-neutral-900 text-white shadow-xs transition-transform hover:scale-105 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-brand-700 dark:bg-neutral-100 dark:text-neutral-900"
                      >
                        <X className="h-3 w-3" aria-hidden="true" />
                      </button>
                    </div>
                  ) : (
                    <div className="relative inline-flex max-w-[240px] items-center gap-2 rounded-xl bg-neutral-100 py-2 pr-7 pl-2.5 text-xs font-medium text-neutral-800 ring-1 ring-neutral-200/80 dark:bg-neutral-800 dark:text-neutral-100 dark:ring-neutral-700">
                      <FileText className="h-4 w-4 shrink-0 text-brand-700 dark:text-brand-400" aria-hidden="true" />
                      <span className="truncate">{stagedImage.fileName}</span>
                      <button
                        type="button"
                        aria-label={t('assistant.imageRemove')}
                        onClick={() => clearStagedImage(true)}
                        className="absolute right-1.5 top-1/2 -translate-y-1/2 grid h-5 w-5 cursor-pointer place-items-center rounded-full text-neutral-500 transition-colors hover:bg-neutral-200 hover:text-neutral-900 dark:text-neutral-400 dark:hover:bg-neutral-700 dark:hover:text-white"
                      >
                        <X className="h-3 w-3" aria-hidden="true" />
                      </button>
                    </div>
                  )
                ) : undefined
              }
              hasAttachment={Boolean(stagedImage)}
              maxLength={1200}
              onStopSending={handleStop}
              onVoiceToggle={() => {
                voiceSpeaker.clearError();
                clearVoiceBurst();
                if (voiceInput.status === 'idle') {
                  const base = inputText.trim();
                  voiceBaseTextRef.current = base;
                  setVoiceBaseWordCount(base ? base.split(/\s+/).filter(Boolean).length : 0);
                }
                voiceInput.toggle();
              }}
            />
            </div>
          </form>
        </section>
      </div>
      </div>
      <CameraCaptureModal
        open={cameraOpen}
        onClose={() => setCameraOpen(false)}
        onCapture={handleImageSelect}
        labels={{
          title: t('assistant.cameraTitle'),
          capture: t('assistant.cameraCapture'),
          switchCamera: t('assistant.cameraSwitch'),
          cancel: t('assistant.cameraCancel'),
          unsupported: t('assistant.cameraUnsupported'),
          permissionDenied: t('assistant.cameraPermissionDenied'),
          notFound: t('assistant.cameraNotFound'),
          failed: t('assistant.cameraFailed'),
          uploadFallback: t('assistant.cameraUploadFallback'),
        }}
      />
      <LiveDocumentScanModal
        open={liveScanOpen}
        onClose={closeLiveScan}
        language={language}
        autoDetectLanguage={autoReply}
        voiceAiConfigured={voiceInputAiConfigured}
        isSpeakingReply={voiceSpeaker.state !== 'idle'}
        initialIntro={liveInitialIntro}
        onUnlockAudio={voiceSpeaker.unlockAudio}
        onStopSpeakingReply={voiceSpeaker.stop}
        onSpeakReply={({ messageId, spokenText, replyLanguage, bundledAudio, onAudioStart }) => {
          void voiceSpeaker.speakLiveTurn({
            messageId,
            fullSpokenText: spokenText,
            language: replyLanguage,
            voice: 'Kore',
            bundledAudio,
            onAudioStart,
          });
        }}
        onDocumentScanned={handleLiveDocumentScanned}
        onAskLiveQuestion={handleAskLiveQuestion}
        labels={{
          title: t('assistant.liveTitle'),
          close: t('assistant.liveClose'),
          personaIntro: t('assistant.livePersonaIntro'),
          personaGoodbye: t('assistant.livePersonaGoodbye'),
          hideText: t('assistant.liveHideText'),
          showText: t('assistant.liveShowText'),
          muteMic: t('assistant.liveMuteMic'),
          unmuteMic: t('assistant.liveUnmuteMic'),
          sendVoiceNow: t('assistant.liveSendVoiceNow'),
          toggleTextChat: t('assistant.liveToggleTextChat'),
          textPlaceholder: t('assistant.liveTextPlaceholder'),
          sendTextMessage: t('assistant.send'),
          scanningDoc: t('assistant.liveScanningDoc'),
          transcribing: t('assistant.voiceTranscribing'),
          thinking: t('assistant.liveThinking'),
          unsupported: t('assistant.cameraUnsupported'),
          cameraDenied: t('assistant.cameraPermissionDenied'),
          micDeniedNotice: t('assistant.liveMicDeniedNotice'),
          scanFailed: t('assistant.liveScanFailed'),
        }}
      />
    </WorkspaceShell>
  );
}
