import { MOCK_KNOWLEDGE_CHUNKS } from '@/src/data/mock/knowledge';
import type { KnowledgeChunk, SourceReference, SupportedLanguage } from '@/src/types';

export interface RagQueryInput {
  query: string;
  language: SupportedLanguage;
  serviceId?: string;
  topK?: number;
}

export interface RagQueryResult {
  chunks: KnowledgeChunk[];
  sources: SourceReference[];
  hasSufficientContext: boolean;
  notice?: string;
}

export interface KnowledgeRetriever {
  query(input: RagQueryInput): Promise<RagQueryResult>;
}

export function queryKnowledgeBaseSync(input: RagQueryInput): RagQueryResult {
  const normalizedQuery = input.query.toLowerCase();
  const tokens = normalizedQuery
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((t) => t.length > 1);

  const candidates = input.serviceId
    ? MOCK_KNOWLEDGE_CHUNKS.filter((chunk) => chunk.serviceId === input.serviceId)
    : MOCK_KNOWLEDGE_CHUNKS;
  const scored = candidates.map((chunk) => {
    let score = 0;
    for (const kw of chunk.keywords) {
      if (normalizedQuery.includes(kw)) {
        score += 3;
      }
      for (const token of tokens) {
        if (kw.includes(token)) {
          score += 1;
        }
      }
    }
    for (const token of tokens) {
      if (chunk.content.toLowerCase().includes(token)) {
        score += 1;
      }
    }
    return { chunk, score };
  })
    .filter((item) => item.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, input.topK ?? 3);

  const chunks = scored.map((s) => s.chunk);
  const sources: SourceReference[] = chunks.map((chunk) => ({
    id: chunk.id,
    title: chunk.sourceTitle,
    department: chunk.department,
    url: chunk.officialUrl,
    retrievedAt: chunk.retrievalDate,
    verificationStatus: chunk.verificationStatus,
    section: chunk.documentIdentifier,
    language: chunk.language,
  }));

  return {
    chunks,
    sources,
    hasSufficientContext: chunks.length > 0,
    notice:
      chunks.length === 0
        ? 'Insufficient verified local knowledge found for this query. Showing general preparation guidance.'
        : undefined,
  };
}

export class MockRagRetriever implements KnowledgeRetriever {
  async query(input: RagQueryInput): Promise<RagQueryResult> {
    return queryKnowledgeBaseSync(input);
  }
}

export const ragRetriever: KnowledgeRetriever = new MockRagRetriever();
