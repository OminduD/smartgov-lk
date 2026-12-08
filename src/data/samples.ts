import type { ServiceRequirement } from '@/src/types';

/** A fictional, watermarked picture of what an item looks like, with notes for its numbered markers. */
export interface Sample {
  id: string;
  src: string;
  alt: string;
  /** Notes in marker order (1, 2, 3…); markers are drawn on the image by scripts/demo/make-samples.mjs. */
  notes: string[];
  /** True when the picture has numbered markers; otherwise notes are plain tips. */
  numbered: boolean;
}

const base = import.meta.env?.BASE_URL ?? '/';
const at = (path: string) => `${base}${path}`;

/** Matched against an item's title and document type, first hit wins. */
const samples: Array<{ match: RegExp; sample: Sample }> = [
  {
    match: /envelope/i,
    sample: {
      id: 'envelope', src: at('samples/envelope.png'), alt: 'Sample stamped, self-addressed envelope', numbered: true,
      notes: [
        'Stick enough stamps in the top right corner. Ask the post office how much is needed for a registered or normal letter.',
        'Write your own name and full postal address (with postal code) in the middle, clearly, in capitals.',
        'Use a long envelope so the certificate fits without folding too much.',
      ],
    },
  },
  {
    match: /photo.*(slip|acknowledg)|studio/i,
    sample: {
      id: 'photo-slip', src: at('demo/photo-slip.png'), alt: 'Sample photo studio acknowledgement slip', numbered: false,
      notes: ['Get it from an authorised studio after your digital photo is taken.', 'Keep it safe and bring the original slip with your application.'],
    },
  },
  {
    match: /photo(graph)?s?\b/i,
    sample: {
      id: 'photo', src: at('samples/photo.png'), alt: 'Sample passport-style photograph with size guides', numbered: true,
      notes: [
        'Recent colour photo on a plain, light background — no shadows or patterns.',
        'Face the camera, eyes open, mouth closed, no hat or tinted glasses.',
        'Your head should fill most of the height. Check the exact size the office asks for (often 35 × 45 mm).',
      ],
    },
  },
  {
    match: /grama niladhari|\bgn\b|ds\s*-?\s*4|residence certificate|character certificate/i,
    sample: {
      id: 'gn-certificate', src: at('samples/gn-certificate.png'), alt: 'Sample Grama Niladhari certificate', numbered: true,
      notes: [
        'Your GN division and Divisional Secretariat must be the ones where you actually live.',
        'Name, NIC number and address must match your NIC exactly.',
        'It needs the Grama Niladhari’s signature and official seal — unsigned copies are refused.',
        'Check the date: many offices only accept a recent certificate.',
      ],
    },
  },
  {
    match: /passbook|bank account|account confirmation|bank details/i,
    sample: {
      id: 'passbook', src: at('samples/passbook.png'), alt: 'Sample bank passbook first page', numbered: true,
      notes: [
        'The account must be in your own name, spelt as on your NIC.',
        'Copy the account number carefully — one wrong digit and payments fail.',
        'Use the first page that shows the branch and account type (individual, not joint, if the scheme asks for that).',
      ],
    },
  },
  {
    match: /medical|fitness/i,
    sample: {
      id: 'medical-certificate', src: at('samples/medical-certificate.png'), alt: 'Sample medical certificate', numbered: true,
      notes: [
        'A recent photo is attached and stamped by the medical officer.',
        'Your name and NIC number match your NIC; eyesight and hearing results are filled in.',
        'Check it is still valid on the day you apply.',
      ],
    },
  },
  {
    match: /\ba\s*\/\s*l\b|advanced level|result sheet|\bo\s*\/\s*l\b|exam results/i,
    sample: {
      id: 'al-results', src: at('samples/al-results.png'), alt: 'Sample exam result sheet', numbered: true,
      notes: [
        'Your index number — you will type it into the application exactly.',
        'Each subject and its grade.',
        'The Z-score or total, if shown; it decides selection for university courses.',
      ],
    },
  },
  {
    match: /affidavit/i,
    sample: {
      id: 'affidavit', src: at('samples/affidavit.png'), alt: 'Sample affidavit', numbered: true,
      notes: [
        'Your full name, NIC number and address at the top.',
        'Say clearly what you are declaring (for example, that two spellings are the same person).',
        'Sign it yourself…',
        '…in front of a Justice of the Peace or Commissioner for Oaths, who signs and stamps it.',
      ],
    },
  },
  {
    match: /receipt|payment/i,
    sample: {
      id: 'receipt', src: at('samples/receipt.png'), alt: 'Sample payment receipt', numbered: true,
      notes: [
        'The office or bank that took the payment and the receipt number.',
        'The amount and what it was for — it must be the right fee for your application.',
        'The date and the cashier’s stamp or signature. Keep the original; hand in a copy only if asked.',
      ],
    },
  },
  {
    match: /passport(?!.*(photo|form|k-?35))/i,
    sample: {
      id: 'passport', src: at('samples/passport.png'), alt: 'Sample passport bio-data page', numbered: true,
      notes: [
        'The passport number — copy it exactly where a form asks for it.',
        'Name and date of birth must match your NIC and birth certificate.',
        'Check the date of expiry; bring the bio-data page and any observation pages.',
      ],
    },
  },
  {
    match: /driving licence|\b(b1?|current|damaged|defaced)\b.*licence/i,
    sample: {
      id: 'driving-licence', src: at('samples/driving-licence.png'), alt: 'Sample driving licence', numbered: true,
      notes: [
        'Licence number and your name as on your NIC.',
        'The vehicle classes you already hold.',
        'Expiry date — renew before it runs out.',
      ],
    },
  },
  {
    match: /police (complaint|report)|complaint/i,
    sample: {
      id: 'police-report', src: at('samples/police-report.png'), alt: 'Sample police complaint copy', numbered: true,
      notes: [
        'The police station and the complaint (CIB/RIB) number.',
        'What was lost or stolen, with the document number if you know it.',
        'Officer’s signature and station stamp — ask for a certified copy.',
      ],
    },
  },
  {
    match: /\bnic\b|national identity card|identity card/i,
    sample: {
      id: 'nic', src: at('demo/nic.png'), alt: 'Sample National Identity Card', numbered: false,
      notes: ['Bring the original card and a clear photocopy of both sides.', 'Your name and date of birth must match your other documents.', 'If the card is damaged or the photo is unclear, replace it first.'],
    },
  },
  {
    match: /birth certificate|birth entry/i,
    sample: {
      id: 'birth-certificate', src: at('demo/birth-certificate.png'), alt: 'Sample birth certificate', numbered: false,
      notes: ['Use a certified copy from the Registrar — not a photocopy.', 'Your name, date and place of birth are read from here, so check them first.', 'Some offices want a recently issued copy; ask if yours is old or worn.'],
    },
  },
];

export function sampleFor(requirement: Pick<ServiceRequirement, 'title' | 'documentType'>): Sample | undefined {
  const text = `${requirement.title} ${requirement.documentType}`;
  return samples.find(({ match }) => match.test(text))?.sample;
}

/** Every sample, for tooling (translation extraction). */
export const allSamples = (): Sample[] => samples.map((s) => s.sample);
