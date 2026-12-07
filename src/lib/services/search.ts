import type { GovernmentService, ServiceCategory } from '@/src/types';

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
};

function normalizeSearchText(value: string): string {
  return value.normalize('NFKC').toLowerCase().replace(/\s+/g, ' ').trim();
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

      if (!matchesAllTokens) return null;

      let score = 0;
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

export interface NaturalLanguageGuidance {
  matched: boolean;
  topic: 'nic_replacement' | 'passport_renewal' | 'police_clearance' | 'none';
  message: string;
  officialUrl?: string;
  officialDepartment?: string;
  relatedServiceIds: string[];
}

/**
 * Provides honest, deterministic guidance when a citizen asks a natural-language question
 * about a service outside the currently supported preparation checklists (e.g. lost NIC).
 */
export function detectOutOfScopeCitizenIntent(query: string): NaturalLanguageGuidance {
  const q = normalizeSearchText(query);
  if (!q) return { matched: false, topic: 'none', message: '', relatedServiceIds: [] };

  if (/\b(lost|replace|replacement|new|missing)\b.*\b(nic|identity card|id card)\b|\b(nic|identity card)\b.*\b(lost|replace|missing)\b|හැඳුනුම්පත|அடையாள அட்டை/iu.test(q)) {
    return {
      matched: true,
      topic: 'nic_replacement',
      message:
        'Lost or replacement National Identity Card (NIC) workflows are outside CivicReady’s active checklists. Consult the Department for Registration of Persons (DRP) directly. If you also need a certified copy of your birth certificate for identity preparation, you can use the Birth Certificate Copy guide below.',
      officialDepartment: 'Department for Registration of Persons (DRP)',
      officialUrl: 'https://drp.gov.lk/en/normal.php',
      relatedServiceIds: ['birth-certificate-copy'],
    };
  }

  if (/\b(renew|renewal)\b.*\bpassport\b|\bpassport\b.*\b(renew|renewal)\b|අලුත් කිරීම|புதுப்பித்தல்/iu.test(q)) {
    return {
      matched: true,
      topic: 'passport_renewal',
      message:
        'Passport renewal is outside CivicReady’s first-time adult passport checklist. Check the Department of Immigration & Emigration’s official notice for renewal and online channels.',
      officialDepartment: 'Department of Immigration & Emigration',
      officialUrl: 'https://www.immigration.gov.lk/pages_e.php?id=65',
      relatedServiceIds: ['passport-new'],
    };
  }

  if (/\bpolice clearance\b/iu.test(q)) {
    return {
      matched: true,
      topic: 'police_clearance',
      message:
        'Police Clearance Certificate applications are handled through the official Sri Lanka Police e-Services portal and are outside CivicReady’s active checklists.',
      officialDepartment: 'Sri Lanka Police',
      officialUrl: 'https://eservices.police.lk/ClearanceCertificate/apply',
      relatedServiceIds: [],
    };
  }

  return { matched: false, topic: 'none', message: '', relatedServiceIds: [] };
}

export function getRelatedServices(
  serviceId: string,
  services: readonly GovernmentService[]
): GovernmentService[] {
  return services.filter((service) => service.id !== serviceId);
}

