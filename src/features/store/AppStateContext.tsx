import React, { createContext, useContext, useEffect, useRef, useState } from 'react';
import { findService } from '@/src/data/services/registry';
import { civicApi } from '@/src/lib/api/civicApi';
import type { ApplicationSession, ChatConversation, ChatMessage, ReadinessReport, SupportedLanguage, UploadedDocument, User } from '@/src/types';

const guest: User = { id: 'guest', name: 'Guest Citizen', email: '', preferredLanguage: 'en', authProvider: 'guest', consentGiven: false };
const themeKey = 'civicready_state_v1_theme';

interface AppState {
  user: User;
  theme: 'light' | 'dark';
  setTheme: (theme: 'light' | 'dark') => void;
  sessions: ApplicationSession[];
  documents: UploadedDocument[];
  reports: ReadinessReport[];
  conversations: ChatConversation[];
  updateUser: (patch: Partial<User>) => void;
  signInMock: (params: { name: string; email: string; provider: 'google' | 'email' | 'guest' }) => void;
  signOutMock: () => void;
  createOrGetSessionForService: (serviceId: string) => ApplicationSession;
  updateSession: (sessionId: string, patch: Partial<ApplicationSession>) => void;
  addDocument: (doc: UploadedDocument) => void;
  deleteDocument: (docId: string) => void;
  clearAllDocuments: () => void;
  runSessionAssessment: (sessionId: string) => Promise<ReadinessReport | null>;
  sendChatMessage: (conversationId: string, content: string, language?: SupportedLanguage) => Promise<void>;
  createConversation: (language: SupportedLanguage, initialServiceId?: string) => ChatConversation;
  resetDemoData: () => void;
}

const AppStateContext = createContext<AppState | undefined>(undefined);

export function AppStateProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User>(guest);
  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    try { return localStorage.getItem(themeKey) === '"dark"' ? 'dark' : 'light'; }
    catch { return 'light'; }
  });
  const [sessions, setSessions] = useState<ApplicationSession[]>([]);
  const [documents, setDocuments] = useState<UploadedDocument[]>([]);
  const [reports, setReports] = useState<ReadinessReport[]>([]);
  const [conversations, setConversations] = useState<ChatConversation[]>([]);
  const revisions = useRef(new Map<string, number>());
  const generation = useRef(0);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
    try { localStorage.setItem(themeKey, JSON.stringify(theme)); } catch { /* Theme remains usable in memory. */ }
  }, [theme]);

  function createOrGetSessionForService(serviceId: string): ApplicationSession {
    const service = findService(serviceId)?.service;
    if (!service) throw new Error('CivicReady does not cover this service yet.');
    const existing = sessions.find((session) => session.serviceId === serviceId);
    if (existing) return existing;
    const now = new Date().toISOString();
    const session: ApplicationSession = {
      id: crypto.randomUUID(), userId: 'guest', serviceId, serviceName: service.name,
      currentStep: 1, completedSteps: [], eligibilityAnswers: {}, documentIds: [],
      status: 'in_progress', createdAt: now, updatedAt: now,
    };
    setSessions((previous) => [...previous, session]);
    return session;
  }

  function invalidateReport(sessionId: string) {
    revisions.current.set(sessionId, (revisions.current.get(sessionId) ?? 0) + 1);
    setReports((previous) => previous.filter((report) => report.sessionId !== sessionId));
    setSessions((previous) => previous.map((session) => session.id === sessionId
      ? { ...session, latestReportId: undefined, status: 'in_progress' } : session));
  }

  function updateSession(sessionId: string, patch: Partial<ApplicationSession>) {
    if (patch.eligibilityAnswers) invalidateReport(sessionId);
    setSessions((previous) => previous.map((session) => session.id === sessionId
      ? { ...session, ...patch, updatedAt: new Date().toISOString() } : session));
  }

  function removeEvidence(document: UploadedDocument) {
    if (document.sessionId) void civicApi.remove(document.sessionId, document.id).catch(() => {
      // The server also expires orphaned demo evidence automatically.
    });
  }

  function addDocument(doc: UploadedDocument) {
    if (!doc.sessionId) return;
    const replaced = documents.find((existing) => existing.sessionId === doc.sessionId && existing.requirementId === doc.requirementId);
    if (replaced?.id === doc.id) return;
    invalidateReport(doc.sessionId);
    setDocuments((previous) => [doc, ...previous.filter((existing) =>
      existing.sessionId !== doc.sessionId || existing.requirementId !== doc.requirementId)]);
    setSessions((previous) => previous.map((session) => session.id === doc.sessionId
      ? { ...session, documentIds: [...new Set([...session.documentIds.filter((id) => id !== replaced?.id), doc.id])] } : session));
  }

  function deleteDocument(id: string) {
    const document = documents.find((item) => item.id === id);
    if (document?.sessionId) {
      removeEvidence(document);
      invalidateReport(document.sessionId);
    }
    setDocuments((previous) => previous.filter((item) => item.id !== id));
    setSessions((previous) => previous.map((session) =>
      ({ ...session, documentIds: session.documentIds.filter((documentId) => documentId !== id) })));
  }

  function clearAllDocuments() {
    for (const document of documents) removeEvidence(document);
    for (const session of sessions) invalidateReport(session.id);
    setDocuments([]);
    setSessions((previous) => previous.map((session) => ({ ...session, documentIds: [] })));
  }

  async function runSessionAssessment(sessionId: string) {
    const session = sessions.find((item) => item.id === sessionId);
    if (!session) return null;
    const revision = revisions.current.get(sessionId);
    const currentGeneration = generation.current;
    const ids = documents.filter((document) => document.sessionId === sessionId).map((document) => document.id);
    const report = await civicApi.assess(sessionId, session.serviceId, session.eligibilityAnswers, ids);
    if (revision !== revisions.current.get(sessionId) || currentGeneration !== generation.current) return null;
    setReports((previous) => [report, ...previous.filter((item) => item.sessionId !== sessionId)]);
    updateSession(sessionId, { latestReportId: report.id, status: 'assessed' });
    return report;
  }

  function createConversation(language: SupportedLanguage, serviceId?: string): ChatConversation {
    const conversation: ChatConversation = { id: crypto.randomUUID(), title: 'New Citizen Inquiry', serviceId, language, updatedAt: new Date().toISOString(), messages: [] };
    setConversations((previous) => [conversation, ...previous]);
    return conversation;
  }

  async function sendChatMessage(conversationId: string, content: string, language?: SupportedLanguage) {
    const conversation = conversations.find((item) => item.id === conversationId);
    const assistant = await civicApi.chat({
      message: content, language,
      serviceId: conversation?.serviceId,
      history: (conversation?.messages ?? []).slice(-6).map((message) => ({
        role: message.role, content: [message.content, ...(message.claims ?? []).map((claim) => claim.text)].join('\n').slice(0, 1200),
      })),
    });
    const userMessage: ChatMessage = { id: crypto.randomUUID(), role: 'user', content, timestamp: new Date().toISOString(), language: assistant.language };
    setConversations((previous) => previous.map((item) => item.id === conversationId ? {
      ...item,
      title: item.messages.length ? item.title : content.slice(0, 42),
      serviceId: assistant.detectedServiceId ?? item.serviceId,
      language: assistant.language,
      messages: [...item.messages, userMessage, assistant],
      updatedAt: assistant.timestamp,
    } : item));
  }

  function resetDemoData() {
    generation.current++;
    clearAllDocuments();
    setSessions([]);
    setReports([]);
    setConversations([]);
    setUser(guest);
  }

  return <AppStateContext.Provider value={{
    user, theme, setTheme, sessions, documents, reports, conversations,
    updateUser: (patch) => setUser((previous) => ({ ...previous, ...patch })),
    signInMock: ({ name, email, provider }) => {
      resetDemoData();
      setUser({ ...guest, name, email, authProvider: provider });
    },
    signOutMock: resetDemoData,
    createOrGetSessionForService, updateSession, addDocument, deleteDocument, clearAllDocuments,
    runSessionAssessment, sendChatMessage, createConversation, resetDemoData,
  }}>{children}</AppStateContext.Provider>;
}

export function useAppState() {
  const state = useContext(AppStateContext);
  if (!state) throw new Error('AppStateProvider is required.');
  return state;
}
