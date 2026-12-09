import type { GovernmentService, ServiceRequirement, SourceReference, SupportedLanguage } from '@/src/types';
import { passportService, passportSources, passportSteps } from '../passport';
import { birthCopy, drivingLicence } from './civilServices';
import { nicFirstTime, policeClearance, tinRegistration } from './citizenServices';
import { identityGuides } from './identityGuides';
import { civilRecordGuides } from './civilRecordGuides';
import { drivingGuides } from './drivingGuides';
import { educationGuides } from './educationGuides';
import { welfareGuides } from './welfareGuides';

export type SourcedText = { text: string; source: SourceReference };
export type ServiceDefinition = {
  service: GovernmentService;
  aliases: readonly RegExp[];
  supersedes?: string;
  excluded?: RegExp;
  steps: readonly SourcedText[];
  facts?: readonly (SourcedText & { id: string; keywords: string[] })[];
  evidence: Record<string, { kind: string; maximumAgeMonths?: number }>;
  languages: { sources: SupportedLanguage[]; assistance: SupportedLanguage[] };
  suggestedQuestion: string;
};

const passport: ServiceDefinition = {
  service: passportService,
  aliases: [/\bpassports?\b|\bk\s*-?\s*35\s*a\b|විදේශ ගමන් බලපත්‍ර|පාස්පෝට්|கடவுச்சீட்டு|பாஸ்போர்ட்/iu],
  excluded: /\b(?:renew\w*|lost|stolen|minor|child|dual citizenship|embassy|overseas|abroad)\b|අලුත් කිරීම|புதுப்பித்தல்/iu,
  steps: passportSteps,
  facts: [
    { id: 'online-channel', source: passportSources.online, text: 'The department’s online route is limited to previous passport holders. This guide covers in-person first-time applications.', keywords: ['online', 'internet', 'appointment', 'channel'] },
    { id: 'authorized-studio', source: passportSources.studios, text: 'The department publishes its authorized studio list for digital passport photographs.', keywords: ['studio', 'photo', 'photograph'] },
    { id: 'passport-eligibility', source: passportSources.general, text: passportService.eligibilitySummary.join(' '), keywords: ['eligible', 'eligibility', 'citizen', 'adult'] },
    { id: 'passport-fees-time', source: passportSources.issue, text: 'The department publishes fee and delivery information. Check the current fee and timing for the applicable passport channel.', keywords: ['fee', 'fees', 'cost', 'time', 'long', 'days'] },
  ],
  evidence: {
    'req-passport-form': { kind: 'k35a' }, 'req-passport-birth-cert': { kind: 'birth_certificate' },
    'req-passport-nic': { kind: 'nic' }, 'req-passport-photo-slip': { kind: 'photo_acknowledgment' },
    'req-passport-marriage': { kind: 'marriage_certificate' }, 'req-passport-profession': { kind: 'profession_evidence' },
  },
  languages: { sources: ['en'], assistance: ['en', 'si', 'ta'] },
  suggestedQuestion: 'I need to get a passport. How do I do that?',
};

export const serviceRegistry: readonly ServiceDefinition[] = [
  passport,
  birthCopy,
  drivingLicence,
  tinRegistration,
  policeClearance,
  nicFirstTime,
  ...identityGuides,
  ...civilRecordGuides,
  ...drivingGuides,
  ...educationGuides,
  ...welfareGuides,
];

/** Requirements whose title names an official form, linked to their form map id (§5.1). */
/** Other official forms the person may need instead (offered as a switch on the guide), e.g. E41 for Muslim marriages. */
export const alternativeFormIds: Record<string, string[]> = {
  'req-marriage-certificate-1': ['e41'],
};

const formIds: Record<string, string> = {
  'req-passport-form': 'k35a',
  'req-passport-renewal-2': 'k35a',
  'req-passport-lost-1': 'k35a',
  'req-passport-damaged-2': 'k35a',
  'req-passport-lost-6': 'passport-lost-complaint',
  'req-birth-b63': 'b63',
  'req-nic-form': 'drp1',
  'req-nic-replacement-1': 'drp1',
  'req-nic-amendment-1': 'drp1',
  'req-death-certificate-copy-1': 'b63a',
  'req-death-registration-1': 'cr02',
  'req-death-registration-2': 'b24',
  'req-grama-niladhari-residence-2': 'ds4',
  'req-aswesuma-apply-1': 'aswesuma-application',
  'req-aswesuma-appeal-1': 'aswesuma-claim',
  'req-aswesuma-appeal-2': 'aswesuma-claim',
  'req-aswesuma-appeal-3': 'aswesuma-form-b',
  'req-aswesuma-appeal-4': 'aswesuma-claim',
  // B121 covers General and Kandyan marriages; its first box tells Muslim-marriage applicants to use the E41 map instead.
  'req-marriage-certificate-1': 'b121',
  'req-marriage-registration-1': 'marriage-notice',
};
for (const { service } of serviceRegistry) {
  for (const requirement of service.requirements) {
    const formId = formIds[requirement.id];
    if (formId) requirement.formId ??= formId;
  }
}

export const supportedServices = serviceRegistry.map(({ service }) => service);

/**
 * Helpers Civic AI built at runtime from official websites for services we have no reviewed data for.
 * Kept apart from the reviewed registry: lookups see them, catalogue lists only show them where asked.
 */
const discovered = new Map<string, ServiceDefinition>();
export function registerDiscoveredService(definition: ServiceDefinition) {
  if (serviceRegistry.some(({ service }) => service.id === definition.service.id)) return;
  discovered.set(definition.service.id, definition);
}
export function discoveredServices(): ServiceDefinition[] {
  return [...discovered.values()];
}
const everyDefinition = () => (discovered.size ? [...serviceRegistry, ...discovered.values()] : serviceRegistry);

export function matchServiceDefinitions(question: string) {
  const matches = everyDefinition().filter(({ aliases }) => aliases.some((alias) => alias.test(question)));
  const superseded = new Set(matches.map(({ supersedes }) => supersedes));
  return matches.filter(({ service }) => !superseded.has(service.id));
}

export function findService(id: string | undefined) {
  return everyDefinition().find(({ service }) => service.id === id || service.slug === id);
}
export function findRequirement(id: string, serviceId?: string): { definition: ServiceDefinition; requirement: ServiceRequirement } | undefined {
  for (const definition of serviceId ? everyDefinition().filter(({ service }) => service.id === serviceId) : everyDefinition()) {
    const requirement = definition.service.requirements.find((item) => item.id === id);
    if (requirement) return { definition, requirement };
  }
}
