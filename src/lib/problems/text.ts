import { findRequirement } from '@/src/data/services/registry';

export function requirementTitle(id: string) {
  return findRequirement(id)?.requirement.title ?? id;
}
