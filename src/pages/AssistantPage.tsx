import React, { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  ArrowRight,
  CheckCircle2,
  FileCheck2,
  MessageSquarePlus,
  RotateCcw,
  Send,
  Square,
} from 'lucide-react';
import { WorkspaceShell } from '@/src/components/layout/AppShell';
import {
  type AgentActivity,
  AiOrb,
  AiOrbStatus,
  orbStateFor,
} from '@/src/components/ui/ai-orb';
import { Button } from '@/src/components/ui/button';
import { Input } from '@/src/components/ui/primitives';
import { StreamingAssistantReply } from '@/src/components/ui/streaming-chat';
import { useAppState } from '@/src/features/store/AppStateContext';
import { CivicApiError } from '@/src/lib/api/civicApi';
import { useI18n } from '@/src/lib/i18n';
import { findService, serviceRegistry, supportedServices } from '@/src/data/services/registry';
import { detectOutOfScopeCitizenIntent, filterServices } from '@/src/lib/services/search';
import type { ChatMessage, GovernmentService } from '@/src/types';

const SUGGESTED_PROMPTS = [
  ...serviceRegistry.map((definition) => definition.suggestedQuestion),
  'What documents do I need for a passport?',
  'Can I apply for a passport online?',
  'What should I do if a required passport document is missing?',
  'Where can I find official passport application instructions?',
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
  const segments: { text: string; sourceIds?: string[] }[] = [];
  if (msg.content?.trim()) {
    segments.push({ text: msg.content.trim() });
  }
  if (msg.claims?.length) {
    for (const claim of msg.claims) {
      if (claim.text.trim()) {
        segments.push({ text: claim.text.trim(), sourceIds: claim.sourceIds });
      }
    }
  }
  return segments;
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
  } = useAppState();

  const [activeConvId, setActiveConvId] = useState<string>(() => conversations[0]?.id || '');
  const [inputText, setInputText] = useState('');
  const [chatStatus, setChatStatus] = useState<'ready' | 'submitted' | 'streaming' | 'error'>('ready');
  const [activity, setActivity] = useState<AgentActivity | undefined>(undefined);
  const [hasAnswered, setHasAnswered] = useState(false);
  const [pendingPrompt, setPendingPrompt] = useState<{ convId: string; text: string } | null>(null);
  const [streamingMsgId, setStreamingMsgId] = useState<string | null>(null);
  const [streamStopped, setStreamStopped] = useState(false);
  const [thoughtDurations, setThoughtDurations] = useState<Record<string, number>>({});
  const [autoReply, setAutoReply] = useState(false);
  const [sendError, setSendError] = useState('');
  const [fallbackMatches, setFallbackMatches] = useState<GovernmentService[]>([]);
  const chatContainerRef = useRef<HTMLDivElement>(null);
  const stepTimersRef = useRef<ReturnType<typeof setTimeout>[]>([]);
  const turnSeqRef = useRef(0);

  const sending = chatStatus === 'submitted' || chatStatus === 'streaming';

  const activeConversation =
    conversations.find((c) => c.id === activeConvId) ?? conversations[0];

  const clearStepTimers = () => {
    for (const timer of stepTimersRef.current) {
      clearTimeout(timer);
    }
    stepTimersRef.current = [];
  };

  useEffect(() => clearStepTimers, []);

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

  const orbState = orbStateFor({
    status: chatStatus,
    activity,
    hasDraft: inputText.trim().length > 0,
    hasAnswered,
  });

  const handleNewConversation = () => {
    turnSeqRef.current += 1;
    clearStepTimers();
    const created = createConversation(language);
    setActiveConvId(created.id);
    setInputText('');
    setChatStatus('ready');
    setActivity(undefined);
    setHasAnswered(false);
    setPendingPrompt(null);
    setStreamingMsgId(null);
    setStreamStopped(false);
    setSendError('');
    setFallbackMatches([]);
  };

  const handleStartWorkflow = (serviceId: string) => {
    const session = createOrGetSessionForService(serviceId);
    navigate(`/applications/${session.id}`);
  };

  const handleStop = () => {
    if (pendingPrompt) {
      turnSeqRef.current += 1;
      clearStepTimers();
      setPendingPrompt(null);
      setChatStatus('ready');
      setActivity(undefined);
      return;
    }
    if (streamingMsgId) {
      setStreamStopped(true);
    }
  };

  const handleSend = async (promptOverride?: string) => {
    const text = (promptOverride ?? inputText).trim();
    if (!text || sending) return;

    let targetId = activeConversation?.id;
    if (!targetId) {
      const created = createConversation(language);
      targetId = created.id;
      setActiveConvId(created.id);
    }

    const turnId = ++turnSeqRef.current;
    clearStepTimers();
    setChatStatus('submitted');
    setActivity(undefined);
    setHasAnswered(false);
    setStreamingMsgId(null);
    setStreamStopped(false);
    setPendingPrompt({ convId: targetId, text });
    setInputText('');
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
      const assistant = await sendChatMessage(targetId, text, autoReply ? undefined : language);
      if (turnSeqRef.current !== turnId) return;

      const remainingMs = reducedMotion
        ? 0
        : Math.max(0, MIN_PRE_STREAM_MS - (performance.now() - startedAt));
      if (remainingMs > 0) {
        await new Promise<void>((resolve) => {
          const doneTimer = setTimeout(resolve, remainingMs);
          stepTimersRef.current.push(doneTimer);
        });
      }
      if (turnSeqRef.current !== turnId) return;

      clearStepTimers();
      const elapsedSec = Math.max(1, Math.round((performance.now() - startedAt) / 1000));
      setThoughtDurations((prev) => ({ ...prev, [assistant.id]: elapsedSec }));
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
      setPendingPrompt(null);
      setStreamingMsgId(null);
      setChatStatus('error');
      setActivity(undefined);
      setHasAnswered(false);
      const message = error instanceof Error ? error.message : 'The assistant could not respond.';
      const canFallback = !(error instanceof CivicApiError && error.code === 'ORIGIN_DENIED');
      if (canFallback) {
        const matched = filterServices(supportedServices, text);
        const outOfScope = detectOutOfScopeCitizenIntent(text);
        if (matched.length > 0) {
          setFallbackMatches(matched);
        } else if (outOfScope.matched) {
          setFallbackMatches(
            outOfScope.relatedServiceIds
              .map((id) => supportedServices.find((s) => s.id === id))
              .filter((s): s is GovernmentService => Boolean(s))
          );
        }
      }
      setSendError(
        error instanceof CivicApiError && error.code === 'ORIGIN_DENIED'
          ? message
          : `${message} Send the question again to retry.`
      );
      setInputText(text);
    }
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
                resetConversation(activeConversation.id);
                setChatStatus('ready');
                setActivity(undefined);
                setHasAnswered(false);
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
      <div className="flex flex-1 min-h-0 w-full flex-col">
        {/* Active Chat Area */}
        <section className="flex min-h-0 min-w-0 flex-1 flex-col">
          <div ref={chatContainerRef} className="flex-1 min-h-0 overflow-y-auto px-4 py-6 sm:px-8">
            <div className="mx-auto flex min-h-full w-full max-w-3xl flex-col space-y-5">
            {!hasMessages && !showPendingForActive ? (
              <div className="my-auto flex flex-col items-center justify-center py-12 text-center">
                <AiOrb decorative size="lg" state={orbState} className="mb-3" />
                <h2 className="font-display text-xl font-semibold text-neutral-900 dark:text-white">
                  Ask about any Sri Lankan citizen service
                </h2>
                <p className="mt-1.5 max-w-md text-sm text-neutral-600 dark:text-neutral-400">
                  Start by asking a question or picking a topic below to receive tailored checklists and readiness steps.
                </p>
                <div className="mt-6 flex max-w-2xl flex-wrap justify-center gap-2">
                  {SUGGESTED_PROMPTS.slice(0, 6).map((prompt) => (
                    <Button
                      key={prompt}
                      size="sm"
                      variant="ghost"
                      onClick={() => void handleSend(prompt)}
                      className="h-auto whitespace-normal rounded-full bg-sand/75 px-3.5 py-2 text-left text-neutral-800 hover:bg-sand dark:bg-neutral-800 dark:text-neutral-100 dark:hover:bg-neutral-700"
                    >
                      {prompt}
                    </Button>
                  ))}
                </div>
              </div>
            ) : (
              <>
                {activeConversation?.messages.map((msg) => {
                  if (msg.role === 'user') {
                    return (
                      <div key={msg.id} className="flex flex-col items-end gap-2">
                        <div className="w-fit max-w-full rounded-xl bg-brand-700 px-4 py-3 text-sm leading-relaxed text-white [overflow-wrap:anywhere] sm:max-w-2xl dark:bg-brand-600">
                          <p>{msg.content}</p>
                        </div>
                      </div>
                    );
                  }

                  const secs = thoughtDurations[msg.id] ?? 2;
                  const segments = buildMessageSegments(msg);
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

                      {msg.structuredCard.primaryAction && (
                        <div className="mt-3 flex flex-wrap gap-2 pt-2">
                          <Link to={msg.structuredCard.primaryAction.route}>
                            <Button size="sm" variant="default">
                              {msg.structuredCard.primaryAction.label}
                              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                            </Button>
                          </Link>
                          {msg.structuredCard.serviceId && (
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
                    <StreamingAssistantReply
                      key={msg.id}
                      segments={segments}
                      sources={msg.sources}
                      thoughts={DEFAULT_THOUGHTS}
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
                      extraContent={structuredNode}
                    />
                  );
                })}

                {showPendingForActive && pendingPrompt && (
                  <>
                    <div className="flex flex-col items-end gap-2">
                      <div className="w-fit max-w-full rounded-xl bg-brand-700 px-4 py-3 text-sm leading-relaxed text-white [overflow-wrap:anywhere] sm:max-w-2xl dark:bg-brand-600">
                        <p>{pendingPrompt.text}</p>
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
            <div className="mx-auto w-full max-w-3xl">
            <p className="mb-2 text-xs text-neutral-600 dark:text-neutral-400">{t('workflow.chatPrivacy')}</p>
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
                          Prepare: {language === 'si' ? svc.nameSi : language === 'ta' ? svc.nameTa : svc.name}
                        </Button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}
            <div className="flex items-center gap-2">
              <Input
                aria-label="Ask AI Assistant"
                value={inputText}
                onChange={(e) => {
                  setInputText(e.target.value);
                  if (chatStatus === 'error') {
                    setChatStatus('ready');
                  }
                }}
                placeholder={t('workflow.askService')}
                className="min-w-0 flex-1 bg-white dark:bg-neutral-900"
                disabled={sending}
                maxLength={1200}
              />
              {sending ? (
                <Button type="button" variant="secondary" onClick={handleStop}>
                  <Square className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
                  <span>Stop</span>
                </Button>
              ) : (
                <Button type="submit" disabled={!inputText.trim()}>
                  <Send className="h-4 w-4" aria-hidden="true" />
                  <span className="hidden sm:inline">{t('assistant.send')}</span>
                </Button>
              )}
            </div>
            </div>
          </form>
        </section>
      </div>
    </WorkspaceShell>
  );
}
