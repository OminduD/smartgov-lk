import { findService, matchServiceDefinitions, serviceRegistry, type ServiceDefinition } from '../../src/data/services/registry';
import type { SourceReference } from '../../src/types';
import type { z } from 'zod';
import type { chatRequest } from '../validation';

export type Passage = { id: string; serviceId: string; source: SourceReference; text: string; keywords: string[]; procedure?: boolean };

function passagesFor({ service, steps, facts }: ServiceDefinition): Passage[] {
  const procedurePrefix = service.id === 'passport-new' ? '' : `${service.id}-`;
  const references = new Map(service.officialSources.map((reference) => [reference.id, reference]));
  return [
    ...steps.map(({ text, source }, index) => ({
      id: `${procedurePrefix}procedure-${index + 1}`, serviceId: service.id, text, source, procedure: true,
      keywords: ['apply', 'procedure', 'step', 'appointment', 'instructions', 'office'],
    })),
    ...service.requirements.map((requirement) => {
      const source = references.get(requirement.sourceIds?.[0] ?? '');
      if (!source) throw new Error(`Missing source for ${requirement.id}`);
      return { id: requirement.id, serviceId: service.id, source, text: requirement.description, keywords: ['documents', 'checklist', 'required', 'missing', 'requirements', requirement.title] };
    }),
    ...(facts ?? []).map((fact) => ({ ...fact, serviceId: service.id })),
  ];
}

const passages = serviceRegistry.flatMap(passagesFor);
export const passportPassages = passages.filter(({ serviceId }) => serviceId === 'passport-new');
const localTopics: readonly [RegExp, string][] = [
  [/ලේඛන|ஆவண|தேவையான/iu, 'documents checklist'],
  [/අයදුම්|விண்ணப்ப/iu, 'apply application'],
  [/මාර්ගගත|இணைய/iu, 'online'],
  [/ගාස්තු|கட்டணம்/iu, 'fee payment'],
  [/කාලය|காலம்/iu, 'time'],
  [/තැපැල්|தபால்/iu, 'postal delivery'],
  [/පරීක්ෂණ|தேர்வு/iu, 'test'],
  [/බදු|வரி/iu, 'tax tin'],
  [/පොලිස්|பொலிஸ்|காவல்/iu, 'police complaint clearance'],
  [/නැති|සොරකම්|தொலைந்த|இழந்த|திருட/iu, 'lost stolen police complaint replacement'],
  [/හානි|சேதம|கிழிந்த/iu, 'damaged defaced replacement'],
  [/අලුත්|කල් ඉකුත්|புதுப்பி|காலாவதி/iu, 'renewal expire validity'],
  [/ලියාපදිංචි|பதிவு/iu, 'register registration'],
  [/පිටපත|நகல்/iu, 'copy certified'],
];
const followUp = /\b(?:documents?|checklist|required|apply|application|online|appointment|fees?|pay|cost|time|missing|studio|photo|instructions?|where|next|bring|original|cop(?:y|ies)|nic|birth certificate|how long|test|medical|postal|post|delivery|age|permit|tin|tax|email|mobile|pdf|size|kb|affidavit|citizenship|grama niladhari|school|police report|police complaint|form|abroad|overseas|embassy|mission|surname|stamps?|visa|witness(?:es)?|record|search|translation|fine|penalty|counter|found|certificate|payment|urgent|registration|registered|expire[ds]?|validity|residence|height|licen[cs]e|passport|gn)\b/iu;
const isFollowUp = (question: string) => followUp.test(question) || localTopics.some(([pattern]) => pattern.test(question));
const normalize = (value: string) => value.normalize('NFKC').replace(/[’‘]/g, "'").replace(/\s+/g, ' ').trim();
const aliasesMatch = (definition: ServiceDefinition, question: string) => definition.aliases.some((alias) => alias.test(question));
const asksAboutEvidence = /\b(?:do i need|should i (?:bring|show|submit|take)|can i use|is (?:an? |my |the )?.{1,40} required)\b/iu;
const namesAnotherRoute = /\b(?:first[- ]?time|first passport|first nic|first driving licen[cs]e|new light.vehicle|certified cop(?:y|ies)|cop(?:y|ies) of)\b|සහතික කළ පිටපත|சான்றளிக்கப்பட்ட நகல்/iu;

export function identifyService(input: z.infer<typeof chatRequest>): string {
  const question = normalize(input.message);
  const active = findService(input.serviceId);
  const candidates = matchServiceDefinitions(question);
  if (active && asksAboutEvidence.test(question) && !namesAnotherRoute.test(question)
    && (candidates.includes(active) || candidates.length === 1 && !candidates[0].supersedes)) return active.service.id;
  if (candidates.length > 1) return 'clarify';
  const explicit = candidates[0];
  if (active && explicit && explicit.service.id === active.supersedes && !namesAnotherRoute.test(question)) return active.service.id;
  if (explicit?.service.id === 'birth-certificate-copy' && active && active !== explicit && !/\b(?:copy|copies|b\s*63)\b/iu.test(question)) {
    return active.service.id;
  }
  if (explicit?.service.id === 'nic-first-time' && active && active !== explicit && !/\b(?:first[- ]?time|new nic|d\.?r\.?p|apply|get)\b/iu.test(question)) {
    return active.service.id;
  }
  if (explicit?.excluded?.test(question)) return 'unsupported';
  if (explicit) return explicit.service.id;
  if (active?.excluded?.test(question)) return 'unsupported';
  if (active && isFollowUp(question)) return active.service.id;
  const imageService = findService(input.imageContext?.detectedServiceId)?.service.id;
  if (imageService) return imageService;
  return 'clarify';
}

const tokens = (text: string) => new Set(normalize(text).toLowerCase().match(/[\p{L}\p{M}\p{N}]+/gu) ?? []);
const common = new Set('a i to for the it my get how what when why can do is need should does where of and about in you passport passports'.split(' '));

export function retrievePassages(serviceId: string, rawQuestion: string, corpus = passages, extraQueryText?: string): Passage[] {
  const service = findService(serviceId);
  if (!service) return [];
  const question = normalize(rawQuestion);
  const extra = extraQueryText ? normalize(extraQueryText) : '';
  const baseService = findService(service.supersedes);
  const explicit = aliasesMatch(service, question) || Boolean(baseService && aliasesMatch(baseService, question));
  if (!explicit && !isFollowUp(question) && !asksAboutEvidence.test(question) && !extra) return [];
  const expanded = localTopics.filter(([pattern]) => pattern.test(question)).map(([, terms]) => terms);
  const terms = [...tokens([question, extra, ...expanded].filter(Boolean).join(' '))].filter((term) => !common.has(term));
  const index = corpus.filter((entry) => entry.serviceId === serviceId)
    .map((entry) => ({ entry, keywords: tokens(entry.keywords.join(' ')), content: tokens(entry.text) }));
  if (!index.length) return [];
  const ranked = index.map(({ entry, keywords, content }) => ({
    entry,
    score: terms.reduce((sum, term) => {
      if (!keywords.has(term) && !content.has(term)) return sum;
      const frequency = index.filter((item) => item.keywords.has(term) || item.content.has(term)).length;
      return sum + (keywords.has(term) ? 4 : 1) / frequency;
    }, 0),
  })).filter(({ score }) => score > 0).sort((a, b) => b.score - a.score);
  if (!ranked.length && !explicit && !extra) return [];
  const rankedEntries = ranked.map(({ entry }) => entry);
  const base = index.filter(({ entry }) => entry.procedure).map(({ entry }) => entry);
  const fallback = !rankedEntries.length && extra ? index.slice(0, 6).map(({ entry }) => entry) : [];
  return [...new Map([...rankedEntries.slice(0, 8), ...base, ...rankedEntries.slice(8), ...fallback].map((entry) => [entry.id, entry])).values()].slice(0, 12);
}
