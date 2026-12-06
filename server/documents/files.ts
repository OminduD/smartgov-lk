import { ApiError } from '../errors';

export const maxDocumentBytes = 4 * 1024 * 1024;
const signatures = {
  'application/pdf': Buffer.from('%PDF-'),
  'image/jpeg': Buffer.from([0xff, 0xd8, 0xff]),
  'image/png': Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
};
type SupportedMime = keyof typeof signatures;

export function validateDocumentBytes(bytes: unknown, contentType: string | undefined) {
  const mime = contentType?.split(';')[0].trim().toLowerCase();
  if (!mime || !Object.hasOwn(signatures, mime)) {
    throw new ApiError(415, 'UNSUPPORTED_FILE', 'Choose a PDF, JPEG or PNG file.');
  }
  const supportedMime = mime as SupportedMime;
  if (!Buffer.isBuffer(bytes) || bytes.length > maxDocumentBytes) {
    throw new ApiError(413, 'FILE_TOO_LARGE', 'Choose a file up to 4 MiB.');
  }
  const signature = signatures[supportedMime];
  const trailer = bytes.subarray(Math.max(0, bytes.length - 512));
  const resemblesCompleteFile = supportedMime === 'application/pdf'
    ? /%%EOF\s*$/.test(trailer.toString('latin1')) && !/\/Encrypt\b/.test(bytes.toString('latin1'))
    : supportedMime === 'image/jpeg'
      ? bytes.at(-2) === 0xff && bytes.at(-1) === 0xd9
      : bytes.subarray(-8, -4).equals(Buffer.from('IEND'));
  if (bytes.length < 20 || !bytes.subarray(0, signature.length).equals(signature) || !resemblesCompleteFile) {
    throw new ApiError(415, 'INVALID_FILE', 'The file bytes do not match a supported complete, unencrypted document.');
  }
  return { bytes, mime: supportedMime };
}
