import type { GovernmentService, ServiceRequirement, SourceReference, SupportedLanguage } from '@/src/types';
import { passportService, passportSources, passportSteps } from '../passport';
import { birthCopy, drivingLicence } from './civilServices';
import { nicFirstTime, policeClearance, tinRegistration } from './citizenServices';
import { identityGuides } from './identityGuides';
import { civilRecordGuides } from './civilRecordGuides';
import { drivingGuides } from './drivingGuides';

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
];
export const supportedServices = serviceRegistry.map(({ service }) => service);
export function matchServiceDefinitions(question: string) {
  const matches = serviceRegistry.filter(({ aliases }) => aliases.some((alias) => alias.test(question)));
  const superseded = new Set(matches.map(({ supersedes }) => supersedes));
  return matches.filter(({ service }) => !superseded.has(service.id));
}

export function findService(id: string | undefined) {
  return serviceRegistry.find(({ service }) => service.id === id || service.slug === id);
}
export function findRequirement(id: string, serviceId?: string): { definition: ServiceDefinition; requirement: ServiceRequirement } | undefined {
  for (const definition of serviceId ? serviceRegistry.filter(({ service }) => service.id === serviceId) : serviceRegistry) {
    const requirement = definition.service.requirements.find((item) => item.id === id);
    if (requirement) return { definition, requirement };
  }
}
