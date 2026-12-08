import type { GovernmentService, ServiceCategory } from '@/src/types';
import { matchServiceDefinitions } from '@/src/data/services/registry';

const SERVICE_KEYWORDS: Record<string, string[]> = {
  'passport-new': [
    'passport', 'passports', 'k35a', 'k 35a', 'k-35a', 'immigration', 'emigration', 'travel document',
    'පාස්පෝට්', 'විදේශ ගමන් බලපත්‍රය', 'ගමන් බලපත්‍ර',
    'கடவுச்சீட்டு', 'பாஸ்போர்ட்',
  ],
  'birth-certificate-copy': [
    'birth certificate', 'birth cert', 'b63', 'b 63', 'b-63', 'rgd', 'registrar general', 'ebmd', 'e-bmd',
    'උප්පැන්න', 'උප්පැන්න සහතිකය', 'සහතික කළ පිටපත',
    'பிறப்பு', 'பிறப்புச் சான்றிதழ்', 'பிறப்பு சான்றிதழ்',
  ],
  'driving-licence-new': [
    'driving licence', 'driving license', 'drivers license', "driver's license", 'driver license',
    'dmt', 'ntmi', 'motor traffic', 'learner permit', 'light vehicle',
    'රියදුරු', 'රියදුරු බලපත්‍රය',
    'ஓட்டுநர்', 'சாரதி', 'சாரதி அனுமதிப்பத்திரம்', 'ஓட்டுநர் உரிமம்',
  ],
  'tin-registration': [
    'tin', 'taxpayer identification', 'tax number', 'ird', 'inland revenue', 'ramis', 'tpr',
    'බදු', 'බදු අංකය', 'ආදායම් බදු',
    'வரி', 'வரி எண்', 'உள்நாட்டு இறைவரி',
  ],
  'police-clearance': [
    'police clearance', 'clearance certificate', 'police report', 'sl police',
    'පොලිස්', 'පොලිස් නිෂ්කාශන', 'පොලිස් වාර්තාව',
    'பொலிஸ்', 'பொலிஸ் நற்சான்றிதழ்', 'காவல்துறை அனுமதி',
  ],
  'nic-first-time': [
    'nic', 'national identity card', 'identity card', 'id card', 'drp', 'drp1', 'drp/1',
    'හැඳුනුම්පත', 'ජාතික හැඳුනුම්පත',
    'அடையாள அட்டை', 'தேசிய அடையாள அட்டை',
  ],
};

function normalizeSearchText(value: string): string {
  return value.normalize('NFKC').toLowerCase().replace(/[’‘]/g, "'").replace(/\s+/g, ' ').trim();
}

/**
 * Filters and ranks government services by category and multilingual search query.
 */
export function filterServices(
  services: readonly GovernmentService[],
  query: string,
  category: 'all' | ServiceCategory = 'all'
): GovernmentService[] {
  const byCategory = category === 'all'
    ? [...services]
    : services.filter((service) => service.category === category);

  const normalizedQuery = normalizeSearchText(query);
  if (!normalizedQuery) return byCategory;

  const compactQuery = normalizedQuery.replace(/[\s-]+/g, '');
  const tokens = normalizedQuery.split(' ').filter(Boolean);
  const intentMatches = new Set(matchServiceDefinitions(normalizedQuery)
    .filter((definition) => !definition.excluded?.test(normalizedQuery))
    .map(({ service }) => service.id));

  const scored = byCategory
    .map((service) => {
      const titles = [service.name, service.nameSi, service.nameTa].map(normalizeSearchText);
      const summaries = [service.department, service.shortDescription, service.description].map(normalizeSearchText);
      const details = [
        ...service.requirements.flatMap((req) => [req.title, req.description]),
        ...(SERVICE_KEYWORDS[service.id] ?? []),
      ].map(normalizeSearchText);

      const allFields = [...titles, ...summaries, ...details];
      const combined = allFields.join(' ');
      const compactCombined = combined.replace(/[\s-]+/g, '');

      const matchesAllTokens =
        tokens.every((token) => combined.includes(token)) ||
        (compactQuery.length >= 3 && compactCombined.includes(compactQuery));

      const matchesIntent = intentMatches.has(service.id);
      if (!matchesAllTokens && !matchesIntent) return null;

      let score = matchesIntent ? 200 : 0;
      for (const title of titles) {
        if (title === normalizedQuery) score += 100;
        else if (title.includes(normalizedQuery)) score += 50;
        else if (tokens.every((token) => title.includes(token))) score += 30;
      }
      for (const summary of summaries) {
        if (summary.includes(normalizedQuery)) score += 15;
      }
      for (const detail of details) {
        if (detail.includes(normalizedQuery) || (compactQuery.length >= 3 && detail.replace(/[\s-]+/g, '').includes(compactQuery))) {
          score += 10;
        }
      }
      return { service, score };
    })
    .filter((entry): entry is { service: GovernmentService; score: number } => entry !== null);

  scored.sort((a, b) => b.score - a.score);
  return scored.map((entry) => entry.service);
}

export function getRelatedServices(
  serviceId: string,
  services: readonly GovernmentService[]
): GovernmentService[] {
  return services.filter((service) => service.id !== serviceId);
}

