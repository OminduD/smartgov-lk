import type { GovernmentService, ServiceRequirement, SourceReference } from '@/src/types';

/** Items the person fills in by hand (forms, applications, notices, printouts) as opposed to documents they collect. */
export function isFormLike(requirement: Pick<ServiceRequirement, 'title' | 'formId'>): boolean {
  if (requirement.formId) return true;
  // An official form code in the title (B121, E41, K35A, CR02, DS 4, MTA 30, D.R.P/1) means it is a form.
  if (formCodeIn(requirement.title) && !/\breceipt\b|\bnumber\b|\bslip\b|certificate\b|licen[cs]e\b/i.test(requirement.title)) return true;
  return /\bform\b|\bapplication\b|\bnotice\b|printout|\bdeclaration\b/i.test(requirement.title)
    && !/\bfee\b|receipt|\bnumber\b|\bdetails\b/i.test(requirement.title);
}

/** A Sri Lankan official form code in the text, e.g. "B121", "E41", "K35A", "CR02", "DS 4", "MTA 30", "D.R.P/1". */
export function formCodeIn(text: string): string | undefined {
  return /\b(?:[A-Z]{1,3}\s?-?\d{1,3}[A-Z]?|D\.R\.P\/\d)(?![\w.])/.exec(text)?.[0];
}

const looksLikeForm =(s: SourceReference) =>
  /\.pdf($|\?)/i.test(s.url) && /form|application|declaration|apply|cr\s*0?\d|b\s*-?\s*\d{2,3}a?\b/i.test(`${s.title} ${decodeURIComponent(s.url)}`)
  && !/handbook|guide(line)?|advert|gazette|circular/i.test(`${s.title} ${s.url}`);

/** The official blank form PDF for an item, if one of its (or its service's) sources is a form. */
export function officialFormPdf(service: GovernmentService, requirement: ServiceRequirement): SourceReference | undefined {
  const own = service.officialSources.filter((s) => requirement.sourceIds?.includes(s.id));
  // When the item names a form code, the PDF must be that form (B24 must not open the CR02 PDF).
  const code = formCodeIn(requirement.title);
  const squash = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, '');
  const matches = (s: SourceReference) => looksLikeForm(s) && (!code || squash(`${s.title} ${decodeURIComponent(s.url)}`).includes(squash(code).replace(/^([a-z]+)0*/, '$1')));
  return own.find(matches) ?? (own.some((s) => /\.pdf/i.test(s.url)) ? undefined : service.officialSources.find(matches));
}
