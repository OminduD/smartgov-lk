import { matchServiceDefinitions, supportedServices } from '@/src/data/services/registry';
import { filterServices } from '@/src/lib/services/search';
import type { GovernmentService } from '@/src/types';

export type IntentMatch = { serviceId: string; confidence: 'high' | 'medium' };

/**
 * Local-first intent ranking (no network). `confident` is true only when the
 * registry's alias rules point at exactly one service — then the UI can jump
 * straight to that helper without asking Gemini.
 */
export function rankLocalIntent(text: string, limit = 5): { suggestions: GovernmentService[]; confident: IntentMatch | null } {
  const query = text.trim();
  if (!query) return { suggestions: [], confident: null };
  const aliasMatches = matchServiceDefinitions(query).map(({ service }) => service);
  const searched = filterServices(supportedServices, query);
  const seen = new Set<string>();
  const suggestions = [...aliasMatches, ...searched].filter((s) => (seen.has(s.id) ? false : (seen.add(s.id), true))).slice(0, limit);
  const confident = aliasMatches.length === 1 ? { serviceId: aliasMatches[0].id, confidence: 'high' as const } : null;
  return { suggestions, confident };
}
