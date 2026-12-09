import { findService } from '@/src/data/services/registry';
import type { GovernmentService, SupportedLanguage } from '@/src/types';

/** Service name in the UI language (falls back to English). */
export function serviceName(service: GovernmentService, language: SupportedLanguage): string {
  return (language === 'si' ? service.nameSi : language === 'ta' ? service.nameTa : service.name) || service.name;
}

/** The official form code printed on the service's main form, e.g. "K35A", "B 63", "D.R.P/1". */
export function formCodeOf(service: GovernmentService): string | undefined {
  for (const requirement of service.requirements) {
    const match = requirement.title.match(/\bForm\s+([A-Z][A-Z0-9./ -]*?\d+[A-Za-z]?)\b/) ?? requirement.title.match(/\(([A-Z](?:\.?[A-Z])+\.?\/\d+)\)/);
    if (match) return match[1].replace(/\s+/g, ' ').trim();
  }
  return undefined;
}

/** Most-used helpers, shown as quick chips on Home. Ids must exist in the registry. */
export const popularServiceIds = ['passport-new', 'birth-certificate-copy', 'nic-first-time', 'driving-licence-new'] as const;

/** Services that are submitted through an official online portal (the browser extension helps there). */
export function onlineChannelUrl(service: GovernmentService): string | undefined {
  if (!/\bonline\b|e-services|portal/i.test(`${service.shortDescription} ${service.description}`)) return undefined;
  const facts = findService(service.id)?.facts ?? [];
  return facts.find((f) => /online|portal/i.test(f.id))?.source.url ?? service.officialSources[0]?.url;
}
