import { tc } from '@/src/lib/i18n-content/store';
import { findRequirement } from '@/src/data/services/registry';

export function requirementTitle(id: string, language = 'en') {
  const title = findRequirement(id)?.requirement.title;
  return title ? tc(title, language) : id;
}
