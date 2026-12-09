import type { GovernmentService, SourceReference } from '@/src/types';
import type { ServiceDefinition, SourcedText } from './registry';

const reviewed = '2026-12-08';

export function reference(id: string, department: string, title: string, url: string, section: string): SourceReference {
  return { id, department, title, url, section, retrievedAt: reviewed, language: 'en', verificationStatus: 'verified_reference' };
}

type Document = [title: string, description: string, source: SourceReference, mandatory?: boolean];
type Answer = [id: string, question: string, keywords: string[], answer: string, source: SourceReference];
type Guide = Pick<GovernmentService, 'id' | 'name' | 'nameSi' | 'nameTa' | 'category' | 'department' | 'description' | 'eligibilitySummary'> &
  Pick<ServiceDefinition, 'aliases' | 'supersedes' | 'suggestedQuestion' | 'steps'> & {
    documents: Document[];
    answers: Answer[];
    fees: SourcedText;
    timing: SourcedText;
    /** Official blank form PDFs, listed as sources so the item's "Official form (PDF)" link can find them. */
    forms?: SourceReference[];
  };

export function officialGuide(guide: Guide): ServiceDefinition {
  const { aliases, supersedes, suggestedQuestion, steps, documents, answers, fees, timing, forms = [], ...summary } = guide;
  const { id } = summary;
  const sources = [...steps.map(({ source }) => source), ...documents.map(([, , source]) => source),
    ...answers.map(([, , , , source]) => source), fees.source, timing.source, ...forms];
  const facts = [
    { id: `${id}-fees`, ...fees, keywords: ['fee', 'fees', 'charge', 'cost', 'payment', 'penalty', 'fine'] },
    { id: `${id}-timing`, ...timing, keywords: ['time', 'days', 'hours', 'how long', 'processing', 'delivery', 'collect'] },
    ...answers.map(([key, , keywords, text, source]) => ({ id: `${id}-${key}`, keywords, text, source })),
  ];

  return {
    service: {
      ...summary,
      slug: id,
      shortDescription: summary.description,
      procedureSteps: steps.map(({ text }) => text),
      feesNote: fees.text,
      processingTimeNote: timing.text,
      lastReviewed: reviewed,
      verificationStatus: 'verified_reference',
      officialSources: [...new Map(sources.map((source) => [source.id, source])).values()],
      readinessAvailable: false,
      eligibilityQuestions: [],
      requirements: documents.map(([title, description, source, mandatory = true], index) => ({
        id: `req-${id}-${index + 1}`, serviceId: id, documentType: title, title, description, mandatory,
        requiredFields: [], acceptedFormats: [], sourceIds: [source.id], verificationStatus: 'verified_reference',
      })),
      faqs: answers.map(([, question, , answer, source]) => ({ question, answer, sourceId: source.id })),
    },
    aliases, supersedes, steps, facts, suggestedQuestion, evidence: {},
    languages: { sources: ['en'], assistance: ['en', 'si', 'ta'] },
  };
}

export function serviceIntent(topic: RegExp, action: RegExp): RegExp {
  return new RegExp(`(?:${topic.source}).{0,45}(?:${action.source})|(?:${action.source}).{0,45}(?:${topic.source})`, 'iu');
}

export function unlessIntent(pattern: RegExp, exception: RegExp): RegExp {
  return new RegExp(`^(?!.*(?:${exception.source})).*(?:${pattern.source})`, 'iu');
}
