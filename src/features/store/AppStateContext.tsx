import React, { createContext, useContext, useEffect, useRef, useState } from 'react';
import { findService } from '@/src/data/services/registry';
import { civicApi } from '@/src/lib/api/civicApi';
import {
  DEFAULT_REMINDER_PREFERENCES,
  type PreparationDeadline,
  type ReminderPreferences,
} from '@/src/lib/notifications/reminders';
import type { ApplicationSession, ChatConversation, ChatImageAttachment, ChatMessage, ReadinessReport, SupportedLanguage, UploadedDocument, User } from '@/src/types';

const guest: User = { id: 'guest', name: 'Guest Citizen', email: '', preferredLanguage: 'en', authProvider: 'guest', consentGiven: false };
const themeKey = 'civicready_state_v1_theme';
const prefsKey = 'civicready_state_v1_prefs';

function readStoredPrefs(): {
  savedServiceIds: string[];
  recentServiceIds: string[];
  deadlines: PreparationDeadline[];
  reminderPreferences: ReminderPreferences;
} {
  try {
    const raw = localStorage.getItem(prefsKey);
    if (!raw) return { savedServiceIds: [], recentServiceIds: [], deadlines: [], reminderPreferences: DEFAULT_REMINDER_PREFERENCES };
    const parsed = JSON.parse(raw) as Partial<ReturnType<typeof readStoredPrefs>>;
    return {
      savedServiceIds: Array.isArray(parsed.savedServiceIds) ? parsed.savedServiceIds.filter((x) => typeof x === 'string') : [],
      recentServiceIds: Array.isArray(parsed.recentServiceIds) ? parsed.recentServiceIds.filter((x) => typeof x === 'string') : [],
      deadlines: Array.isArray(parsed.deadlines) ? parsed.deadlines : [],
      reminderPreferences: parsed.reminderPreferences
        ? { ...DEFAULT_REMINDER_PREFERENCES, ...parsed.reminderPreferences }
        : DEFAULT_REMINDER_PREFERENCES,
    };
  } catch {
    return { savedServiceIds: [], recentServiceIds: [], deadlines: [], reminderPreferences: DEFAULT_REMINDER_PREFERENCES };
  }
}

interface AppState {
  user: User;
  theme: 'light' | 'dark';
  setTheme: (theme: 'light' | 'dark') => void;
  sessions: ApplicationSession[];
  documents: UploadedDocument[];
  reports: ReadinessReport[];
  conversations: ChatConversation[];
  savedServiceIds: string[];
  recentServiceIds: string[];
  deadlines: PreparationDeadline[];
  dismissedReminderIds: string[];
  reminderPreferences: ReminderPreferences;
  toggleSaveService: (serviceId: string) => void;
  recordServiceView: (serviceId: string) => void;
  addDeadline: (input: { title: string; dueDate: string; serviceId?: string }) => void;
  toggleDeadlineComplete: (id: string) => void;
  removeDeadline: (id: string) => void;
  dismissReminder: (id: string) => void;
  updateReminderPreferences: (patch: Partial<ReminderPreferences>) => void;
  updateUser: (patch: Partial<User>) => void;
  signInMock: (params: { name: string; email: string; provider: 'google' | 'email' | 'guest' }) => void;
  signOutMock: () => void;
  createOrGetSessionForService: (serviceId: string) => ApplicationSession;
  updateSession: (sessionId: string, patch: Partial<ApplicationSession>) => void;
  addDocument: (doc: UploadedDocument) => void;
  deleteDocument: (docId: string) => void;
  clearAllDocuments: () => void;
  runSessionAssessment: (sessionId: string) => Promise<ReadinessReport | null>;
  sendChatMessage: (
    conversationId: string,
    content: string,
    language?: SupportedLanguage,
    newImageAttachment?: ChatImageAttachment,
    hideDefaultPrompt?: boolean
  ) => Promise<ChatMessage>;
  setConversationImage: (conversationId: string, image: ChatImageAttachment | undefined) => void;
  createConversation: (language: SupportedLanguage, initialServiceId?: string) => ChatConversation;
  resetConversation: (conversationId: string) => void;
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
  const initialPrefs = useRef(readStoredPrefs());
  const [savedServiceIds, setSavedServiceIds] = useState<string[]>(initialPrefs.current.savedServiceIds);
  const [recentServiceIds, setRecentServiceIds] = useState<string[]>(initialPrefs.current.recentServiceIds);
  const [deadlines, setDeadlines] = useState<PreparationDeadline[]>(initialPrefs.current.deadlines);
  const [dismissedReminderIds, setDismissedReminderIds] = useState<string[]>([]);
  const [reminderPreferences, setReminderPreferences] = useState<ReminderPreferences>(initialPrefs.current.reminderPreferences);
  const revisions = useRef(new Map<string, number>());
  const generation = useRef(0);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
    try { localStorage.setItem(themeKey, JSON.stringify(theme)); } catch { /* Theme remains usable in memory. */ }
  }, [theme]);

  useEffect(() => {
    try {
      localStorage.setItem(prefsKey, JSON.stringify({ savedServiceIds, recentServiceIds, deadlines, reminderPreferences }));
    } catch { /* Non-PII preferences remain usable in memory. */ }
  }, [savedServiceIds, recentServiceIds, deadlines, reminderPreferences]);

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

  function setConversationImage(conversationId: string, image: ChatImageAttachment | undefined) {
    setConversations((previous) => previous.map((item) => {
      if (item.id !== conversationId) return item;
      if (item.activeImage?.previewUrl && item.activeImage.previewUrl !== image?.previewUrl) {
        URL.revokeObjectURL(item.activeImage.previewUrl);
      }
      return { ...item, activeImage: image };
    }));
  }

  async function sendChatMessage(
    conversationId: string,
    content: string,
    language?: SupportedLanguage,
    newImageAttachment?: ChatImageAttachment,
    hideDefaultPrompt?: boolean
  ) {
    const conversation = conversations.find((item) => item.id === conversationId);
    const activeAttachment = newImageAttachment ?? conversation?.activeImage;
    const assistant = await civicApi.chat({
      message: content,
      language,
      serviceId: conversation?.serviceId,
      imageContext: activeAttachment?.context,
      history: (conversation?.messages ?? []).slice(-6).map((message) => ({
        role: message.role, content: [message.content, ...(message.claims ?? []).map((claim) => claim.text)].join('\n').slice(0, 1200),
      })),
    });
    const userMessage: ChatMessage = {
      id: crypto.randomUUID(),
      role: 'user',
      content,
      timestamp: new Date().toISOString(),
      language: assistant.language,
      ...(newImageAttachment ? {
        attachedImage: {
          fileName: newImageAttachment.fileName,
          attachmentKind: newImageAttachment.context.attachmentKind,
          previewUrl: newImageAttachment.previewUrl,
          hideDefaultPrompt,
        },
      } : {}),
    };
    setConversations((previous) => previous.map((item) => item.id === conversationId ? {
      ...item,
      title: item.messages.length ? item.title : (hideDefaultPrompt ? newImageAttachment?.fileName ?? content : content).slice(0, 42),
      serviceId: assistant.detectedServiceId ?? item.serviceId,
      activeImage: newImageAttachment ?? item.activeImage,
      language: assistant.language,
      messages: [...item.messages, userMessage, assistant],
      updatedAt: assistant.timestamp,
    } : item));
    return assistant;
  }

  function resetConversation(conversationId: string) {
    setConversations((previous) => previous.map((item) => {
      if (item.id !== conversationId) return item;
      if (item.activeImage?.previewUrl) URL.revokeObjectURL(item.activeImage.previewUrl);
      return {
        ...item, title: 'New Citizen Inquiry', serviceId: undefined, activeImage: undefined, messages: [], updatedAt: new Date().toISOString(),
      };
    }));
  }

  function toggleSaveService(serviceId: string) {
    setSavedServiceIds((previous) => previous.includes(serviceId)
      ? previous.filter((id) => id !== serviceId)
      : [...previous, serviceId]);
  }

  function recordServiceView(serviceId: string) {
    setRecentServiceIds((previous) => [serviceId, ...previous.filter((id) => id !== serviceId)].slice(0, 6));
  }

  function addDeadline(input: { title: string; dueDate: string; serviceId?: string }) {
    const title = input.title.trim();
    if (!title || !/^\d{4}-\d{2}-\d{2}$/.test(input.dueDate)) return;
    setDeadlines((previous) => [
      { id: crypto.randomUUID(), title, dueDate: input.dueDate, serviceId: input.serviceId, completed: false },
      ...previous,
    ]);
  }

  function toggleDeadlineComplete(id: string) {
    setDeadlines((previous) => previous.map((d) => d.id === id ? { ...d, completed: !d.completed } : d));
  }

  function removeDeadline(id: string) {
    setDeadlines((previous) => previous.filter((d) => d.id !== id));
  }

  function dismissReminder(id: string) {
    setDismissedReminderIds((previous) => (previous.includes(id) ? previous : [...previous, id]));
  }

  function updateReminderPreferences(patch: Partial<ReminderPreferences>) {
    setReminderPreferences((previous) => ({ ...previous, ...patch }));
  }

  function resetDemoData() {
    generation.current++;
    clearAllDocuments();
    setSessions([]);
    setReports([]);
    setConversations((previous) => {
      for (const item of previous) {
        if (item.activeImage?.previewUrl) URL.revokeObjectURL(item.activeImage.previewUrl);
      }
      return [];
    });
    setDismissedReminderIds([]);
    setUser(guest);
  }

  return <AppStateContext.Provider value={{
    user, theme, setTheme, sessions, documents, reports, conversations,
    savedServiceIds, recentServiceIds, deadlines, dismissedReminderIds, reminderPreferences,
    toggleSaveService, recordServiceView, addDeadline, toggleDeadlineComplete, removeDeadline,
    dismissReminder, updateReminderPreferences,
    updateUser: (patch) => setUser((previous) => ({ ...previous, ...patch })),
    signInMock: ({ name, email, provider }) => {
      resetDemoData();
      setUser({ ...guest, name, email, authProvider: provider });
    },
    signOutMock: resetDemoData,
    createOrGetSessionForService, updateSession, addDocument, deleteDocument, clearAllDocuments,
    runSessionAssessment, sendChatMessage, setConversationImage, createConversation, resetConversation, resetDemoData,
  }}>{children}</AppStateContext.Provider>;
}

export function useAppState() {
  const state = useContext(AppStateContext);
  if (!state) throw new Error('AppStateProvider is required.');
  return state;
}
