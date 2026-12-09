import { normalizeUpload } from '@/src/lib/media/normalizeUpload';

/** Fictional sample documents (public/demo, made by scripts/demo/make-demo.mjs) for one invented person. */
export const demoSets: Record<string, Record<string, string>> = {
  'passport-new': {
    'req-passport-form': '/demo/k35a-filled-with-mistakes.pdf',
    'req-passport-birth-cert': '/demo/birth-certificate.png',
    'req-passport-nic': '/demo/nic.png',
    'req-passport-photo-slip': '/demo/photo-slip.png',
  },
};

/** Corrected close-ups used by the Fix flow's "use the sample fix" shortcut (Phase 6). */
export const demoFixes: Record<string, string> = {
  'date-of-birth': '/demo/k35a-dob-fixed.png',
  'signature-left': '/demo/signature-fixed.png',
  surname: '/demo/surname-fixed.png',
};

export function demoEnabled(search: string) {
  // Sample documents only when asked for (?demo=1), never by default: people upload their own.
  return new URLSearchParams(search).get('demo') === '1';
}

/** Fetches a demo file and normalises it exactly like a user upload. */
export async function loadDemoFile(url: string) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Could not load ${url}`);
  const blob = await res.blob();
  const file = new File([blob], url.split('/').pop()!, { type: blob.type || (url.endsWith('.pdf') ? 'application/pdf' : 'image/png') });
  return normalizeUpload(file);
}
