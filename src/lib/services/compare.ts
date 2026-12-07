import type { GovernmentService, SupportedLanguage } from '@/src/types';

export interface ServiceComparisonRow {
  serviceId: string;
  name: string;
  department: string;
  purpose: string;
  eligibilityCount: number;
  eligibilityHighlights: string[];
  mandatoryDocsCount: number;
  conditionalDocsCount: number;
  requiredDocuments: string[];
  stepCount: number;
  stepsPreview: string[];
  feesNote: string;
  processingTimeNote: string;
  officialSourcesCount: number;
  officialSources: Array<{ title: string; url: string }>;
  lastReviewed: string;
}

const UNAVAILABLE = 'Not specified in current verified guide';

/**
 * Builds a side-by-side comparison matrix for selected services using only verified catalogue data.
 */
export function buildServiceComparison(
  services: readonly GovernmentService[],
  language: SupportedLanguage = 'en'
): ServiceComparisonRow[] {
  return services.map((service) => {
    const localizedName =
      language === 'si' ? service.nameSi : language === 'ta' ? service.nameTa : service.name;
    const mandatoryDocs = service.requirements.filter((r) => r.mandatory && !r.appliesWhen);
    const conditionalDocs = service.requirements.filter((r) => Boolean(r.appliesWhen));

    return {
      serviceId: service.id,
      name: localizedName || service.name,
      department: service.department || UNAVAILABLE,
      purpose: service.shortDescription || service.description || UNAVAILABLE,
      eligibilityCount: service.eligibilitySummary.length,
      eligibilityHighlights: service.eligibilitySummary,
      mandatoryDocsCount: mandatoryDocs.length,
      conditionalDocsCount: conditionalDocs.length,
      requiredDocuments: service.requirements.map((r) => r.title),
      stepCount: service.procedureSteps.length,
      stepsPreview: service.procedureSteps,
      feesNote: service.feesNote?.trim() || UNAVAILABLE,
      processingTimeNote: service.processingTimeNote?.trim() || UNAVAILABLE,
      officialSourcesCount: service.officialSources.length,
      officialSources: service.officialSources.map((s) => ({ title: s.title, url: s.url })),
      lastReviewed: service.lastReviewed || UNAVAILABLE,
    };
  });
}
