import type { PillStatus } from '@/src/components/ui/status-pill';
import type { EligibilityQuestion, GovernmentService, ServiceRequirement } from '@/src/types';
import { filterApplicableRequirements } from '@/src/lib/validation/readinessEngine';
import { currentVersion, type Pack } from './types';

export type ItemStatus =
  | { kind: 'todo' }
  | { kind: 'added' }
  | { kind: 'ok' }
  | { kind: 'wrong'; count: number }
  | { kind: 'warn'; count: number };

/** Status of one requirement in a pack, for the Helper list. Open problems win over the stored check result. */
export function itemStatus(pack: Pack | undefined, requirementId: string): ItemStatus {
  const doc = pack?.documents.find((d) => d.requirementId === requirementId);
  const open = (pack?.problems ?? []).filter((p) => p.status === 'open' && p.requirementIds.includes(requirementId));
  const wrong = open.filter((p) => p.severity === 'wrong').length;
  if (wrong) return { kind: 'wrong', count: wrong };
  if (open.length) return { kind: 'warn', count: open.length };
  const version = currentVersion(doc);
  if (!version) return { kind: 'todo' };
  if (version.checkedAt && version.status === 'requirement_satisfied') return { kind: 'ok' };
  return { kind: 'added' };
}

/** Only questions whose answer changes the list (referenced by some requirement's `appliesWhen`). */
export function listChangingQuestions(service: GovernmentService): EligibilityQuestion[] {
  const referenced = new Set(service.requirements.flatMap((r) => Object.keys(r.appliesWhen ?? {})));
  return service.eligibilityQuestions.filter((q) => referenced.has(q.id));
}

/**
 * Answers used for filtering: scope questions are never asked (the "Not you?" line replaces them),
 * so they're treated as confirmed; unanswered list-changing yes/no questions default to "no".
 */
export function effectiveAnswers(service: GovernmentService, answers: Record<string, string>): Record<string, string> {
  const result: Record<string, string> = {};
  for (const q of service.eligibilityQuestions) {
    if (q.id === 'scopeConfirmed') result[q.id] = 'yes';
    else if (answers[q.id] !== undefined) result[q.id] = answers[q.id];
    else if (q.options.some((o) => o.value === 'no')) result[q.id] = 'no';
  }
  return { ...result, ...pickDefined(answers) };
}

function pickDefined(answers: Record<string, string>) {
  return Object.fromEntries(Object.entries(answers).filter(([, v]) => v !== undefined));
}

export function splitRequirements(service: GovernmentService, answers: Record<string, string>): { shown: ServiceRequirement[]; hidden: ServiceRequirement[] } {
  const shown = filterApplicableRequirements(service.requirements, effectiveAnswers(service, answers));
  const shownIds = new Set(shown.map((r) => r.id));
  return { shown, hidden: service.requirements.filter((r) => !shownIds.has(r.id)) };
}

/** Every mandatory shown item has at least one document added. */
export function allMandatoryAdded(pack: Pack | undefined, shown: ServiceRequirement[]): boolean {
  return shown.filter((r) => r.mandatory).every((r) => pack?.documents.some((d) => d.requirementId === r.id && d.versions.length > 0));
}

export function packProgress(pack: Pack, service: GovernmentService): { done: number; total: number } {
  const { shown } = splitRequirements(service, pack.answers);
  const done = shown.filter((r) => {
    const s = itemStatus(pack, r.id).kind;
    return s === 'ok' || s === 'added';
  }).length;
  return { done, total: shown.length };
}

export function pillFor(status: ItemStatus): PillStatus {
  return status.kind;
}
