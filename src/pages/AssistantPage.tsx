import React, { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  ArrowRight,
  CheckCircle2,
  ExternalLink,
  FileCheck2,
  MessageSquarePlus,
  RotateCcw,
  Send,
} from 'lucide-react';
import { WorkspaceShell } from '@/src/components/layout/AppShell';
import { Button } from '@/src/components/ui/button';
import { Input } from '@/src/components/ui/primitives';
import { useAppState } from '@/src/features/store/AppStateContext';
import { CivicApiError } from '@/src/lib/api/civicApi';
import { useI18n } from '@/src/lib/i18n';
import { findService, serviceRegistry, supportedServices } from '@/src/data/services/registry';
import { detectOutOfScopeCitizenIntent, filterServices } from '@/src/lib/services/search';
import { cn } from '@/src/lib/utils';
import type { GovernmentService } from '@/src/types';

const SUGGESTED_PROMPTS = [
  ...serviceRegistry.map((definition) => definition.suggestedQuestion),
  'What documents do I need for a passport?',
  'Can I apply for a passport online?',
  'What should I do if a required passport document is missing?',
  'Where can I find official passport application instructions?',
];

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
  const [sending, setSending] = useState(false);
  const [autoReply, setAutoReply] = useState(false);
  const [sendError, setSendError] = useState('');
  const [fallbackMatches, setFallbackMatches] = useState<GovernmentService[]>([]);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const activeConversation =
    conversations.find((c) => c.id === activeConvId) ?? conversations[0];

  useEffect(() => {
    const requested = findService(searchParams.get('service') ?? undefined);
    if (requested && !activeConversation?.messages.length) {
      setInputText(requested.suggestedQuestion);
    }
  }, [searchParams, activeConversation]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [activeConversation?.messages.length]);

  const handleNewConversation = () => {
    const created = createConversation(language);
    setActiveConvId(created.id);
    setInputText('');
    setSendError('');
    setFallbackMatches([]);
  };

  const handleStartWorkflow = (serviceId: string) => {
    const session = createOrGetSessionForService(serviceId);
    navigate(`/applications/${session.id}`);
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

    setSending(true);
    setSendError('');
    setFallbackMatches([]);
    try {
      await sendChatMessage(targetId, text, autoReply ? undefined : language);
      setInputText('');
    } catch (error) {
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
      setSendError(error instanceof CivicApiError && error.code === 'ORIGIN_DENIED'
        ? message : `${message} Send the question again to retry.`);
      setInputText(text);
    } finally {
      setSending(false);
    }
  };

  return (
    <WorkspaceShell
      title={t('assistant.title')}
      breadcrumbs={[{ label: t('nav.home'), to: '/' }, { label: t('nav.assistant') }]}
      actions={
        <div className="flex flex-wrap items-center gap-2">
          {activeConversation && activeConversation.messages.length > 0 && (
            <Button
              size="sm"
              variant="ghost"
              onClick={() => {
                resetConversation(activeConversation.id);
                setSendError('');
                setFallbackMatches([]);
              }}
            >
              <RotateCcw className="h-4 w-4" aria-hidden="true" />
              Reset chat
            </Button>
          )}
          <Button size="sm" variant="outline" onClick={handleNewConversation}>
            <MessageSquarePlus className="h-4 w-4" aria-hidden="true" />
            {t('assistant.newChat')}
          </Button>
        </div>
      }
    >
      <div className="grid min-h-[640px] grid-cols-1 overflow-hidden rounded-xl border border-slate-200 bg-white lg:grid-cols-12 dark:border-slate-800 dark:bg-slate-900">
        {/* Conversation Sidebar */}
        <aside className="border-b border-slate-200 p-4 lg:col-span-3 lg:border-b-0 lg:border-r dark:border-slate-800">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
              {t('assistant.conversations')}
            </h2>
          </div>

          <div className="space-y-1.5">
            {conversations.map((conv) => (
              <button
                key={conv.id}
                type="button"
                onClick={() => setActiveConvId(conv.id)}
                className={cn(
                  'w-full rounded-lg px-3 py-2 text-left text-xs transition-colors cursor-pointer',
                  conv.id === activeConversation?.id
                    ? 'bg-blue-50 font-semibold text-blue-700 dark:bg-blue-950/60 dark:text-blue-300'
                    : 'text-slate-700 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'
                )}
              >
                <p className="truncate">{conv.title}</p>
                <p className="mt-0.5 text-[11px] font-normal text-slate-500 tabular-nums dark:text-slate-400">
                  {conv.messages.length} messages
                </p>
              </button>
            ))}
          </div>

          <div className="mt-6 border-t border-slate-200 pt-4 dark:border-slate-800">
            <p className="mb-2 text-xs font-semibold text-slate-500 dark:text-slate-400">
              {t('assistant.suggestedTitle')}
            </p>
            <div className="flex flex-col gap-1.5">
              {SUGGESTED_PROMPTS.map((prompt) => (
                <button
                  key={prompt}
                  type="button"
                  onClick={() => void handleSend(prompt)}
                  className="rounded-lg border border-slate-200 px-2.5 py-2 text-left text-xs text-slate-700 transition-colors hover:border-blue-700 hover:bg-blue-50/40 dark:border-slate-800 dark:text-slate-300 dark:hover:border-blue-500 cursor-pointer"
                >
                  {prompt}
                </button>
              ))}
            </div>
          </div>
        </aside>

        {/* Active Chat Area */}
        <section className="flex min-w-0 flex-col lg:col-span-9">
          <div className="border-b border-slate-200 bg-slate-50/60 px-5 py-2.5 text-xs text-slate-600 dark:border-slate-800 dark:bg-slate-950/50 dark:text-slate-400">
            {t('assistant.guidanceBanner')}
          </div>

          <div className="flex-1 space-y-5 overflow-y-auto p-5 max-h-[540px]">
            {!activeConversation || activeConversation.messages.length === 0 ? (
              <div className="flex h-full flex-col items-center justify-center py-12 text-center">
                <h2 className="font-display text-xl font-semibold text-slate-900 dark:text-white">
                  Ask about any Sri Lankan citizen service
                </h2>
                <p className="mt-1.5 max-w-md text-sm text-slate-600 dark:text-slate-400">
                  Start by asking a question or picking a topic below to receive tailored checklists and readiness steps.
                </p>
                <div className="mt-5 flex flex-wrap justify-center gap-2">
                  {SUGGESTED_PROMPTS.slice(0, 3).map((prompt) => (
                    <Button
                      key={prompt}
                      size="sm"
                      variant="outline"
                      onClick={() => void handleSend(prompt)}
                    >
                      {prompt}
                    </Button>
                  ))}
                </div>
              </div>
            ) : (
              activeConversation.messages.map((msg) => (
                <div
                  key={msg.id}
                  className={cn(
                    'flex flex-col gap-2',
                    msg.role === 'user' ? 'items-end' : 'items-start'
                  )}
                >
                  <div
                    className={cn(
                      'w-fit max-w-full rounded-xl px-4 py-3 text-sm leading-relaxed [overflow-wrap:anywhere] sm:max-w-2xl',
                      msg.role === 'user'
                        ? 'bg-blue-700 text-white dark:bg-blue-600'
                        : 'border border-slate-200 bg-slate-50 text-slate-900 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-100'
                    )}
                  >
                    {msg.content && <p>{msg.content}</p>}
                    {msg.claims?.map((claim, index) => (
                      <div key={index} className="mb-2 last:mb-0">
                        <p>{claim.text}</p>
                        <div className="mt-1 flex flex-wrap gap-2 text-xs">
                          {msg.sources?.filter((source) => claim.sourceIds.includes(source.id)).map((source) => (
                            <a key={source.id} href={source.url} target="_blank" rel="noreferrer" className="underline">{source.title}</a>
                          ))}
                        </div>
                      </div>
                    ))}
                    {msg.role === 'assistant' && msg.claims && msg.language !== 'en' && (
                      <p className="mt-2 text-xs opacity-70">{t('workflow.translatedReply')}</p>
                    )}
                  </div>

                  {msg.role === 'assistant' && msg.structuredCard && (
                    <div className="w-full max-w-2xl rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
                      <p className="font-display text-sm font-semibold text-slate-900 dark:text-white">
                        {msg.structuredCard.title}
                      </p>
                      {msg.structuredCard.subtitle && (
                        <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                          {msg.structuredCard.subtitle}
                        </p>
                      )}

                      {msg.structuredCard.items && msg.structuredCard.items.length > 0 && (
                        <ul className="mt-3 space-y-2 border-t border-slate-100 pt-3 dark:border-slate-800">
                          {msg.structuredCard.items.map((item) => (
                            <li key={item.label} className="flex items-start gap-2 text-xs">
                              <CheckCircle2
                                className="mt-0.5 h-3.5 w-3.5 shrink-0 text-blue-700 dark:text-blue-400"
                                aria-hidden="true"
                              />
                              <div>
                                <span className="font-medium text-slate-900 dark:text-slate-100">
                                  {item.label}
                                </span>
                                {item.detail && (
                                  <span className="block text-slate-500 dark:text-slate-400">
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
                              variant="outline"
                              onClick={() => void handleSend(opt.prompt)}
                              className="h-auto max-w-full whitespace-normal text-left [overflow-wrap:anywhere]"
                            >
                              {opt.label}
                            </Button>
                          ))}
                        </div>
                      )}

                      {msg.structuredCard.primaryAction && (
                        <div className="mt-3 flex flex-wrap gap-2 border-t border-slate-100 pt-3 dark:border-slate-800">
                          <Link to={msg.structuredCard.primaryAction.route}>
                            <Button size="sm" variant="default">
                              {msg.structuredCard.primaryAction.label}
                              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                            </Button>
                          </Link>
                          {msg.structuredCard.serviceId && (
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => handleStartWorkflow(msg.structuredCard!.serviceId!)}
                            >
                              <FileCheck2 className="h-3.5 w-3.5" aria-hidden="true" />
                              Start preparation workflow
                            </Button>
                          )}
                        </div>
                      )}
                    </div>
                  )}

                  {msg.role === 'assistant' && msg.sources && msg.sources.length > 0 && (
                    <details className="w-full max-w-2xl rounded-lg border border-slate-200 px-3 py-2 text-xs text-slate-600 dark:border-slate-800 dark:text-slate-400">
                      <summary className="cursor-pointer font-medium text-slate-700 dark:text-slate-300">
                        {t('assistant.sourcesLabel')} ({msg.sources.length})
                      </summary>
                      <div className="mt-2 space-y-2 border-t border-slate-100 pt-2 dark:border-slate-800">
                        {msg.sources.map((src) => (
                          <div key={src.id} className="flex flex-wrap items-center justify-between gap-2">
                            <span>
                              {src.title} · {src.department}
                            </span>
                            <a
                              href={src.url}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center gap-1 font-medium text-blue-700 hover:underline dark:text-blue-400"
                            >
                              Source
                              <ExternalLink className="h-3 w-3" aria-hidden="true" />
                            </a>
                          </div>
                        ))}
                      </div>
                    </details>
                  )}
                </div>
              ))
            )}
            <div ref={messagesEndRef} />
          </div>

          <form
            aria-busy={sending}
            onSubmit={(e) => {
              e.preventDefault();
              void handleSend();
            }}
            className="border-t border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900"
          >
            <p className="mb-2 text-xs text-slate-600 dark:text-slate-400">{t('workflow.chatPrivacy')}</p>
            <label className="mb-2 flex items-center gap-2 text-xs">
              <input type="checkbox" checked={autoReply} onChange={(event) => setAutoReply(event.target.checked)} />
              {t('workflow.autoReply')}
            </label>
            {sendError && (
              <div role="alert" className="mb-3 space-y-2 rounded-lg border border-red-200 bg-red-50/70 p-3 text-xs text-red-800 dark:border-red-900/60 dark:bg-red-950/30 dark:text-red-200">
                <p>{sendError}</p>
                {fallbackMatches.length > 0 && (
                  <div className="border-t border-red-200/70 pt-2 text-slate-800 dark:border-red-900/40 dark:text-slate-200">
                    <p className="font-semibold">Offline verified guide fallback (AI unavailable):</p>
                    <div className="mt-1.5 flex flex-wrap gap-2">
                      {fallbackMatches.map((svc) => (
                        <Button
                          key={svc.id}
                          type="button"
                          size="sm"
                          variant="outline"
                          onClick={() => handleStartWorkflow(svc.id)}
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
                onChange={(e) => setInputText(e.target.value)}
                placeholder={t('workflow.askService')}
                className="min-w-0 flex-1"
                disabled={sending}
                maxLength={1200}
              />
              <Button type="submit" disabled={sending || !inputText.trim()}>
                <Send className="h-4 w-4" aria-hidden="true" />
                <span className="hidden sm:inline">{t('assistant.send')}</span>
              </Button>
            </div>
          </form>
        </section>
      </div>
    </WorkspaceShell>
  );
}
