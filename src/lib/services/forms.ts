import type { GovernmentService, ServiceRequirement, SourceReference } from '@/src/types';

/** Items the person fills in by hand (forms, applications, notices, printouts) as opposed to documents they collect. */
export function isFormLike(requirement: Pick<ServiceRequirement, 'title' | 'formId'>): boolean {
  if (requirement.formId) return true;
  return /\bform\b|\bapplication\b|\bnotice\b|printout|\bdeclaration\b/i.test(requirement.title)
    && !/\bfee\b|receipt|\bnumber\b|\bdetails\b/i.test(requirement.title);
}

const looksLikeForm = (s: SourceReference) =>
  /\.pdf($|\?)/i.test(s.url) && /form|application|declaration|apply|cr\s*0?\d|b\s*-?\s*\d{2,3}a?\b/i.test(`${s.title} ${decodeURIComponent(s.url)}`)
  && !/handbook|guide(line)?|advert|gazette|circular/i.test(`${s.title} ${s.url}`);

/** The official blank form PDF for an item, if one of its (or its service's) sources is a form. */
export function officialFormPdf(service: GovernmentService, requirement: ServiceRequirement): SourceReference | undefined {
  const own = service.officialSources.filter((s) => requirement.sourceIds?.includes(s.id));
  return own.find(looksLikeForm) ?? (own.some((s) => /\.pdf/i.test(s.url)) ? undefined : service.officialSources.find(looksLikeForm));
}
