import { z } from 'zod';
import { MOCK_SERVICES } from '@/src/data/mock/services';
import { generateAssistantResponse } from '@/src/features/assistant/mockAssistantService';
import {
  deriveChecklistStatusFromAnalysis,
  simulateDocumentAnalysis,
} from '@/src/features/document-analysis/mockDocumentAnalyzer';
import { ragRetriever, type RagQueryResult } from '@/src/lib/rag/mockRagEngine';
import {
  calculateReadinessAssessment,
  compareCrossDocumentConsistency,
} from '@/src/lib/validation/readinessEngine';
import type {
  ApplicationSession,
  ChatMessage,
  ConsistencyIssue,
  DocumentAnalysis,
  GovernmentService,
  ReadinessReport,
  UploadedDocument,
} from '@/src/types';

export type ApiResponse<T> =
  | { ok: true; data: T }
  | { ok: false; error: { code: string; message: string } };

const ChatRequestSchema = z.object({
  message: z.string().min(1).max(2000),
  language: z.enum(['en', 'si', 'ta']).default('en'),
  activeServiceId: z.string().optional(),
});

const AnalyzeRequestSchema = z.object({
  documentId: z.string().min(1),
  fileName: z.string().min(1),
  documentType: z.string().min(1),
  simulateUnclear: z.boolean().optional(),
  simulateMismatchName: z.boolean().optional(),
});

const RagRequestSchema = z.object({
  query: z.string().min(1).max(1000),
  language: z.enum(['en', 'si', 'ta']).default('en'),
  serviceId: z.string().optional(),
});

/**
 * Mock API adapter layer mirroring future Next.js / Express REST endpoints:
 * - POST /api/chat
 * - GET /api/services
 * - GET /api/services/[id]
 * - POST /api/documents/analyze
 * - POST /api/documents/compare
 * - POST /api/readiness/assess
 * - POST /api/rag/query
 */
export const mockApiClient = {
  async postChat(payload: unknown): Promise<ApiResponse<ChatMessage>> {
    const parsed = ChatRequestSchema.safeParse(payload);
    if (!parsed.success) {
      return {
        ok: false,
        error: { code: 'VALIDATION_ERROR', message: 'Please enter a valid question.' },
      };
    }
    const response = generateAssistantResponse({
      userInput: parsed.data.message,
      language: parsed.data.language,
      activeServiceId: parsed.data.activeServiceId,
    });
    return { ok: true, data: response };
  },

  async getServices(filters?: {
    query?: string;
    category?: string;
  }): Promise<ApiResponse<GovernmentService[]>> {
    let list = [...MOCK_SERVICES];
    if (filters?.category && filters.category !== 'all') {
      list = list.filter((s) => s.category === filters.category);
    }
    if (filters?.query?.trim()) {
      const q = filters.query.toLowerCase().trim();
      list = list.filter(
        (s) =>
          s.name.toLowerCase().includes(q) ||
          s.nameSi.toLowerCase().includes(q) ||
          s.nameTa.toLowerCase().includes(q) ||
          s.department.toLowerCase().includes(q) ||
          s.shortDescription.toLowerCase().includes(q)
      );
    }
    return { ok: true, data: list };
  },

  async getServiceById(id: string): Promise<ApiResponse<GovernmentService>> {
    const found = MOCK_SERVICES.find((s) => s.id === id || s.slug === id);
    if (!found) {
      return {
        ok: false,
        error: { code: 'NOT_FOUND', message: 'Government service was not found.' },
      };
    }
    return { ok: true, data: found };
  },

  async analyzeDocument(
    payload: unknown
  ): Promise<ApiResponse<{ analysis: DocumentAnalysis; suggestedStatus: UploadedDocument['status'] }>> {
    const parsed = AnalyzeRequestSchema.safeParse(payload);
    if (!parsed.success) {
      return {
        ok: false,
        error: { code: 'VALIDATION_ERROR', message: 'Invalid document analysis payload.' },
      };
    }
    const analysis = simulateDocumentAnalysis(parsed.data);
    const suggestedStatus = deriveChecklistStatusFromAnalysis(analysis);
    return { ok: true, data: { analysis, suggestedStatus } };
  },

  async compareDocuments(
    documents: UploadedDocument[]
  ): Promise<ApiResponse<ConsistencyIssue[]>> {
    const issues = compareCrossDocumentConsistency(documents);
    return { ok: true, data: issues };
  },

  async assessReadiness(params: {
    reportId: string;
    session: ApplicationSession;
    service: GovernmentService;
    documents: UploadedDocument[];
  }): Promise<ApiResponse<ReadinessReport>> {
    const report = calculateReadinessAssessment(params);
    return { ok: true, data: report };
  },

  async queryRag(payload: unknown): Promise<ApiResponse<RagQueryResult>> {
    const parsed = RagRequestSchema.safeParse(payload);
    if (!parsed.success) {
      return {
        ok: false,
        error: { code: 'VALIDATION_ERROR', message: 'Invalid RAG query payload.' },
      };
    }
    const result = await ragRetriever.query(parsed.data);
    return { ok: true, data: result };
  },
};
