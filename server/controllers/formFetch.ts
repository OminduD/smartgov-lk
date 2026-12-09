import { serviceRegistry, discoveredServices } from '../../src/data/services/registry';
import { ApiError } from '../errors';

const MAX_BYTES = 10 * 1024 * 1024;

/**
 * Fetches an official form PDF for the browser (government sites rarely allow cross-origin downloads).
 * Only URLs already listed as official sources in the registry are fetched — never an arbitrary address.
 */
export async function fetchOfficialForm(raw: unknown, fetchImpl: typeof fetch = fetch): Promise<Buffer> {
  const url = typeof raw === 'string' ? raw : '';
  const known = [...serviceRegistry, ...discoveredServices()].some(({ service }) => service.officialSources.some((s) => s.url === url));
  if (!known || !/^https?:\/\//i.test(url)) throw new ApiError(404, 'FORM_NOT_KNOWN', 'This form is not one of our official sources.');
  let res: Response;
  try {
    res = await fetchImpl(url, { redirect: 'follow', headers: { 'User-Agent': 'Mozilla/5.0 (compatible; CivicReady/1.0)' }, signal: AbortSignal.timeout(20_000) });
  } catch {
    throw new ApiError(502, 'FORM_UNREACHABLE', "The department's website didn't answer. Upload a photo or PDF of the form instead.");
  }
  if (!res.ok) throw new ApiError(502, 'FORM_UNREACHABLE', "The department's website didn't give us the form. Upload a photo or PDF of the form instead.");
  const bytes = Buffer.from(await res.arrayBuffer());
  if (bytes.length > MAX_BYTES || bytes.subarray(0, 5).toString('latin1') !== '%PDF-') {
    throw new ApiError(502, 'FORM_NOT_PDF', "The official link didn't return a PDF form. Upload a photo or PDF of the form instead.");
  }
  return bytes;
}
