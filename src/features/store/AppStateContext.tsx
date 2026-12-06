import React, { createContext, useContext, useEffect, useState } from 'react';
import {
  DEFAULT_DEMO_USER,
  INITIAL_APPLICATION_SESSIONS,
  INITIAL_CONVERSATIONS,
  INITIAL_REPORTS,
  SYNTHETIC_PASSPORT_DOCUMENTS,
} from '@/src/data/mock/seedData';
import { MOCK_SERVICES } from '@/src/data/mock/services';
import { mockApiClient } from '@/src/lib/api/mockApiClient';
import { calculateReadinessAssessment } from '@/src/lib/validation/readinessEngine';
import type {
  ApplicationSession,
  ChatConversation,
  ChatMessage,
  ReadinessReport,
  SupportedLanguage,
  UploadedDocument,
  User,
} from '@/src/types';

interface AppStateContextValue {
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
  replaceDocument: (docId: string, updated: UploadedDocument) => void;
  deleteDocument: (docId: string) => void;
  clearAllDocuments: () => void;
  runSessionAssessment: (sessionId: string) => ReadinessReport | null;
  sendChatMessage: (
    conversationId: string,
    content: string,
    language: SupportedLanguage
  ) => Promise<void>;
  createConversation: (language: SupportedLanguage, initialServiceId?: string) => ChatConversation;
  resetDemoData: () => void;
}

const AppStateContext = createContext<AppStateContextValue | undefined>(undefined);

const STORAGE_PREFIX = 'civicready_state_v1_';

function loadFromStorage<T>(key: string, fallback: T): T {
  if (typeof window === 'undefined') return fallback;
  try {
    const raw = window.localStorage.getItem(`${STORAGE_PREFIX}${key}`);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function AppStateProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User>(() => loadFromStorage('user', DEFAULT_DEMO_USER));
  const [theme, setThemeState] = useState<'light' | 'dark'>(() =>
    loadFromStorage('theme', 'light')
  );
  const [sessions, setSessions] = useState<ApplicationSession[]>(() =>
    loadFromStorage('sessions', INITIAL_APPLICATION_SESSIONS)
  );
  const [documents, setDocuments] = useState<UploadedDocument[]>(() =>
    loadFromStorage('documents', SYNTHETIC_PASSPORT_DOCUMENTS)
  );
  const [reports, setReports] = useState<ReadinessReport[]>(() =>
    loadFromStorage('reports', INITIAL_REPORTS)
  );
  const [conversations, setConversations] = useState<ChatConversation[]>(() =>
    loadFromStorage('conversations', INITIAL_CONVERSATIONS)
  );

  useEffect(() => {
    window.localStorage.setItem(`${STORAGE_PREFIX}user`, JSON.stringify(user));
  }, [user]);

  useEffect(() => {
    window.localStorage.setItem(`${STORAGE_PREFIX}theme`, JSON.stringify(theme));
    if (theme === 'dark') {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
  }, [theme]);

  useEffect(() => {
    window.localStorage.setItem(`${STORAGE_PREFIX}sessions`, JSON.stringify(sessions));
  }, [sessions]);

  useEffect(() => {
    window.localStorage.setItem(`${STORAGE_PREFIX}documents`, JSON.stringify(documents));
  }, [documents]);

  useEffect(() => {
    window.localStorage.setItem(`${STORAGE_PREFIX}reports`, JSON.stringify(reports));
  }, [reports]);

  useEffect(() => {
    window.localStorage.setItem(`${STORAGE_PREFIX}conversations`, JSON.stringify(conversations));
  }, [conversations]);

  const setTheme = (next: 'light' | 'dark') => {
    setThemeState(next);
  };

  const updateUser = (patch: Partial<User>) => {
    setUser((prev) => ({ ...prev, ...patch }));
  };

  const signInMock = (params: {
    name: string;
    email: string;
    provider: 'google' | 'email' | 'guest';
  }) => {
    setUser((prev) => ({
      ...prev,
      id: params.provider === 'guest' ? 'user-demo-citizen' : `user-${Date.now()}`,
      name: params.name,
      email: params.email,
      authProvider: params.provider,
    }));
  };

  const signOutMock = () => {
    setUser({
      ...DEFAULT_DEMO_USER,
      name: 'Guest Citizen',
      email: 'guest@civicready.local',
      authProvider: 'guest',
    });
  };

  const createOrGetSessionForService = (serviceId: string): ApplicationSession => {
    const existing = sessions.find((s) => s.serviceId === serviceId);
    if (existing) return existing;
    const service = MOCK_SERVICES.find((s) => s.id === serviceId) ?? MOCK_SERVICES[0];
    const now = new Date().toISOString();
    const created: ApplicationSession = {
      id: `app-${service.id}-${Date.now()}`,
      userId: user.id,
      serviceId: service.id,
      serviceName: service.name,
      currentStep: 1,
      completedSteps: [],
      eligibilityAnswers: {},
      documentIds: [],
      status: 'in_progress',
      createdAt: now,
      updatedAt: now,
    };
    setSessions((prev) => [created, ...prev]);
    return created;
  };

  const updateSession = (sessionId: string, patch: Partial<ApplicationSession>) => {
    setSessions((prev) =>
      prev.map((s) =>
        s.id === sessionId ? { ...s, ...patch, updatedAt: new Date().toISOString() } : s
      )
    );
  };

  const addDocument = (doc: UploadedDocument) => {
    setDocuments((prev) => {
      // If replacing same requirement in same session, swap cleanly
      if (doc.sessionId && doc.requirementId) {
        const filtered = prev.filter(
          (d) => !(d.sessionId === doc.sessionId && d.requirementId === doc.requirementId)
        );
        return [doc, ...filtered];
      }
      return [doc, ...prev];
    });
    if (doc.sessionId) {
      setSessions((prev) =>
        prev.map((s) =>
          s.id === doc.sessionId
            ? {
                ...s,
                documentIds: Array.from(new Set([...s.documentIds, doc.id])),
                updatedAt: new Date().toISOString(),
              }
            : s
        )
      );
    }
  };

  const replaceDocument = (docId: string, updated: UploadedDocument) => {
    setDocuments((prev) => prev.map((d) => (d.id === docId ? updated : d)));
  };

  const deleteDocument = (docId: string) => {
    setDocuments((prev) => prev.filter((d) => d.id !== docId));
    setSessions((prev) =>
      prev.map((s) => ({
        ...s,
        documentIds: s.documentIds.filter((id) => id !== docId),
      }))
    );
  };

  const clearAllDocuments = () => {
    setDocuments([]);
    setSessions((prev) => prev.map((s) => ({ ...s, documentIds: [] })));
  };

  const runSessionAssessment = (sessionId: string): ReadinessReport | null => {
    const session = sessions.find((s) => s.id === sessionId);
    if (!session) return null;
    const service = MOCK_SERVICES.find((s) => s.id === session.serviceId);
    if (!service) return null;

    const sessionDocs = documents.filter(
      (d) => d.sessionId === session.id || session.documentIds.includes(d.id)
    );
    const reportId = session.latestReportId || `rep-${session.serviceId}-${Date.now()}`;
    const report = calculateReadinessAssessment({
      reportId,
      session,
      service,
      documents: sessionDocs,
    });

    setReports((prev) => {
      const exists = prev.some((r) => r.id === report.id);
      return exists ? prev.map((r) => (r.id === report.id ? report : r)) : [report, ...prev];
    });
    updateSession(session.id, {
      latestReportId: report.id,
      status: 'assessed',
    });
    return report;
  };

  const createConversation = (
    language: SupportedLanguage,
    initialServiceId?: string
  ): ChatConversation => {
    const conv: ChatConversation = {
      id: `conv-${Date.now()}`,
      title: 'New Citizen Inquiry',
      serviceId: initialServiceId,
      language,
      updatedAt: new Date().toISOString(),
      messages: [],
    };
    setConversations((prev) => [conv, ...prev]);
    return conv;
  };

  const sendChatMessage = async (
    conversationId: string,
    content: string,
    language: SupportedLanguage
  ): Promise<void> => {
    const userMsg: ChatMessage = {
      id: `msg-u-${Date.now()}`,
      role: 'user',
      content,
      timestamp: new Date().toISOString(),
      language,
    };

    const currentConv = conversations.find((c) => c.id === conversationId);
    const res = await mockApiClient.postChat({
      message: content,
      language,
      activeServiceId: currentConv?.serviceId,
    });

    const assistantMsg: ChatMessage = res.ok
      ? res.data
      : {
          id: `msg-err-${Date.now()}`,
          role: 'assistant',
          content: res.error.message,
          timestamp: new Date().toISOString(),
          language,
        };

    setConversations((prev) =>
      prev.map((c) => {
        if (c.id !== conversationId) return c;
        const nextTitle =
          c.messages.length === 0 ? content.slice(0, 42) : c.title;
        return {
          ...c,
          title: nextTitle,
          serviceId: assistantMsg.detectedServiceId ?? c.serviceId,
          language,
          updatedAt: new Date().toISOString(),
          messages: [...c.messages, userMsg, assistantMsg],
        };
      })
    );
  };

  const resetDemoData = () => {
    setUser(DEFAULT_DEMO_USER);
    setSessions(INITIAL_APPLICATION_SESSIONS);
    setDocuments(SYNTHETIC_PASSPORT_DOCUMENTS);
    setReports(INITIAL_REPORTS);
    setConversations(INITIAL_CONVERSATIONS);
  };

  return (
    <AppStateContext.Provider
      value={{
        user,
        theme,
        setTheme,
        sessions,
        documents,
        reports,
        conversations,
        updateUser,
        signInMock,
        signOutMock,
        createOrGetSessionForService,
        updateSession,
        addDocument,
        replaceDocument,
        deleteDocument,
        clearAllDocuments,
        runSessionAssessment,
        sendChatMessage,
        createConversation,
        resetDemoData,
      }}
    >
      {children}
    </AppStateContext.Provider>
  );
}

export function useAppState(): AppStateContextValue {
  const ctx = useContext(AppStateContext);
  if (!ctx) {
    throw new Error('useAppState must be used within AppStateProvider');
  }
  return ctx;
}
