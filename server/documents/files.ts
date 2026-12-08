import { inflateRawSync } from 'node:zlib';
import { ApiError } from '../errors';

export const maxDocumentBytes = 4 * 1024 * 1024;
const maxExtractedXmlBytes = 2 * 1024 * 1024;
const maxExtractedTextChars = 24_000;

const signatures = {
  'application/pdf': Buffer.from('%PDF-'),
  'image/jpeg': Buffer.from([0xff, 0xd8, 0xff]),
  'image/png': Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
};
type SupportedMime = keyof typeof signatures;

const chatImageSignatures = {
  'image/jpeg': Buffer.from([0xff, 0xd8, 0xff]),
  'image/png': Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
  'image/webp': Buffer.from('RIFF'),
};
export type SupportedChatImageMime = keyof typeof chatImageSignatures;

const docxMime = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
const textMimes = new Set(['text/plain', 'text/csv', 'text/markdown']);

export type ValidatedChatAttachment =
  | { kind: 'inline'; attachmentKind: 'image' | 'document'; mime: SupportedChatImageMime | 'application/pdf'; bytes: Buffer }
  | { kind: 'text'; attachmentKind: 'document'; mime: string; text: string };

function decodeXmlEntities(value: string): string {
  return value.replace(/&(#x[0-9a-fA-F]+|#\d+|amp|lt|gt|quot|apos);/g, (_, entity: string) => {
    switch (entity) {
      case 'amp': return '&';
      case 'lt': return '<';
      case 'gt': return '>';
      case 'quot': return '"';
      case 'apos': return "'";
      default: {
        const code = entity.startsWith('#x')
          ? Number.parseInt(entity.slice(2), 16)
          : Number.parseInt(entity.slice(1), 10);
        return Number.isFinite(code) && code > 0 ? String.fromCodePoint(code) : '';
      }
    }
  });
}

function xmlToPlainText(xml: string): string {
  const structured = xml
    .replace(/<\/w:(?:p|tr)>/g, '\n')
    .replace(/<w:(?:br|cr)[^>]*\/?>/g, '\n')
    .replace(/<w:tab[^>]*\/?>|<\/w:tc>/g, ' ')
    .replace(/<[^>]+>/g, '');
  return decodeXmlEntities(structured)
    .replace(/\r\n?/g, '\n')
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .replace(/[ \t]{2,}/g, ' ')
    .trim();
}

/** Extracts readable text from a DOCX ZIP archive without external dependencies. */
export function extractDocxText(bytes: Buffer): string {
  if (bytes.length < 22 || !bytes.subarray(0, 4).equals(Buffer.from([0x50, 0x4b, 0x03, 0x04]))) {
    throw new ApiError(415, 'INVALID_FILE', 'The file bytes do not match a valid DOCX document.');
  }

  let eocdOffset = -1;
  const searchStart = Math.max(0, bytes.length - 65_557);
  for (let i = bytes.length - 22; i >= searchStart; i--) {
    if (bytes.readUInt32LE(i) === 0x06054b50) {
      eocdOffset = i;
      break;
    }
  }
  if (eocdOffset < 0) {
    throw new ApiError(415, 'INVALID_FILE', 'The DOCX archive directory is missing or corrupted.');
  }

  const entryCount = bytes.readUInt16LE(eocdOffset + 10);
  const cdOffset = bytes.readUInt32LE(eocdOffset + 16);
  if (cdOffset >= eocdOffset) {
    throw new ApiError(415, 'INVALID_FILE', 'The DOCX archive index is invalid.');
  }

  const xmlSections: { order: number; text: string }[] = [];
  let pos = cdOffset;
  let totalXmlBytes = 0;

  for (let i = 0; i < entryCount && pos + 46 <= eocdOffset; i++) {
    if (bytes.readUInt32LE(pos) !== 0x02014b50) break;
    const method = bytes.readUInt16LE(pos + 10);
    const compressedSize = bytes.readUInt32LE(pos + 20);
    const uncompressedSize = bytes.readUInt32LE(pos + 24);
    const nameLen = bytes.readUInt16LE(pos + 28);
    const extraLen = bytes.readUInt16LE(pos + 30);
    const commentLen = bytes.readUInt16LE(pos + 32);
    const localHeaderOffset = bytes.readUInt32LE(pos + 42);
    const nameStart = pos + 46;
    if (nameStart + nameLen > eocdOffset) break;
    const entryName = bytes.subarray(nameStart, nameStart + nameLen).toString('utf8');
    pos = nameStart + nameLen + extraLen + commentLen;

    const isDocXml =
      entryName === 'word/document.xml' ||
      /^word\/header\d*\.xml$/.test(entryName) ||
      /^word\/footer\d*\.xml$/.test(entryName);
    if (!isDocXml) continue;

    if (uncompressedSize > maxExtractedXmlBytes || totalXmlBytes + uncompressedSize > maxExtractedXmlBytes * 2) {
      throw new ApiError(413, 'FILE_TOO_LARGE', 'The DOCX content exceeds the safe extraction limit.');
    }
    if (localHeaderOffset + 30 > cdOffset || bytes.readUInt32LE(localHeaderOffset) !== 0x04034b50) {
      throw new ApiError(415, 'INVALID_FILE', 'The DOCX file contains an invalid entry header.');
    }
    const localNameLen = bytes.readUInt16LE(localHeaderOffset + 26);
    const localExtraLen = bytes.readUInt16LE(localHeaderOffset + 28);
    const dataStart = localHeaderOffset + 30 + localNameLen + localExtraLen;
    const dataEnd = dataStart + compressedSize;
    if (dataEnd > cdOffset) {
      throw new ApiError(415, 'INVALID_FILE', 'The DOCX entry extends beyond the archive.');
    }
    const compressed = bytes.subarray(dataStart, dataEnd);
    let rawXml: Buffer;
    try {
      if (method === 0) {
        rawXml = compressed;
      } else if (method === 8) {
        rawXml = inflateRawSync(compressed, { maxOutputLength: maxExtractedXmlBytes });
      } else {
        throw new ApiError(415, 'INVALID_FILE', 'Unsupported DOCX compression method.');
      }
    } catch (error) {
      if (error instanceof ApiError) throw error;
      throw new ApiError(415, 'INVALID_FILE', 'Could not decompress the DOCX document.');
    }

    totalXmlBytes += rawXml.length;
    const text = xmlToPlainText(rawXml.toString('utf8'));
    if (text) {
      const order = entryName.startsWith('word/header') ? 0 : entryName === 'word/document.xml' ? 1 : 2;
      xmlSections.push({ order, text });
    }
  }

  const combined = xmlSections
    .sort((a, b) => a.order - b.order)
    .map((section) => section.text)
    .join('\n\n')
    .trim();

  if (!combined) {
    throw new ApiError(415, 'INVALID_FILE', 'The DOCX file does not contain readable document text.');
  }
  return combined.slice(0, maxExtractedTextChars);
}

/** Validates raw uploaded bytes for chat image inspection (JPEG, PNG, or WebP up to 4 MiB). */
export function validateChatImageBytes(bytes: unknown, contentType: string | undefined) {
  const mime = contentType?.split(';')[0].trim().toLowerCase();
  if (!mime || !Object.hasOwn(chatImageSignatures, mime)) {
    throw new ApiError(415, 'UNSUPPORTED_FILE', 'Choose a JPEG, PNG, or WebP image.');
  }
  const supportedMime = mime as SupportedChatImageMime;
  if (!Buffer.isBuffer(bytes) || bytes.length > maxDocumentBytes) {
    throw new ApiError(413, 'FILE_TOO_LARGE', 'Choose an image up to 4 MiB.');
  }
  const signature = chatImageSignatures[supportedMime];
  const resemblesCompleteFile = supportedMime === 'image/jpeg'
    ? bytes.at(-2) === 0xff && bytes.at(-1) === 0xd9
    : supportedMime === 'image/png'
      ? bytes.subarray(-8, -4).equals(Buffer.from('IEND'))
      : bytes.length >= 12 && bytes.subarray(8, 12).equals(Buffer.from('WEBP'));
  if (bytes.length < 20 || !bytes.subarray(0, signature.length).equals(signature) || !resemblesCompleteFile) {
    throw new ApiError(415, 'INVALID_FILE', 'The file bytes do not match a supported complete image.');
  }
  return { bytes, mime: supportedMime };
}

/** Validates uploaded bytes for chat attachments (JPEG, PNG, WebP, PDF, DOCX, TXT, CSV, or MD up to 4 MiB). */
export function validateChatAttachment(
  bytes: unknown,
  contentType: string | undefined,
  fileName?: string
): ValidatedChatAttachment {
  const mime = contentType?.split(';')[0].trim().toLowerCase();
  const ext = fileName?.trim().toLowerCase().match(/\.[a-z0-9]+$/)?.[0];
  const genericMime = !mime || mime === 'application/octet-stream';

  if (!Buffer.isBuffer(bytes) || bytes.length > maxDocumentBytes) {
    throw new ApiError(413, 'FILE_TOO_LARGE', 'Choose a file up to 4 MiB.');
  }

  if (mime && Object.hasOwn(chatImageSignatures, mime)) {
    const validated = validateChatImageBytes(bytes, mime);
    return { kind: 'inline', attachmentKind: 'image', ...validated };
  }

  if (mime === 'application/pdf' || (genericMime && ext === '.pdf')) {
    const trailer = bytes.subarray(Math.max(0, bytes.length - 1024));
    const validPdf =
      bytes.length >= 20 &&
      bytes.subarray(0, 5).equals(signatures['application/pdf']) &&
      /%%EOF\s*$/.test(trailer.toString('latin1')) &&
      !/\/Encrypt\b/.test(bytes.toString('latin1'));
    if (!validPdf) {
      throw new ApiError(415, 'INVALID_FILE', 'The file bytes do not match a supported complete, unencrypted PDF.');
    }
    return { kind: 'inline', attachmentKind: 'document', mime: 'application/pdf', bytes };
  }

  if (mime === docxMime || ((genericMime || mime === 'application/zip') && ext === '.docx')) {
    return { kind: 'text', attachmentKind: 'document', mime: docxMime, text: extractDocxText(bytes) };
  }

  if ((mime && textMimes.has(mime)) || (genericMime && (ext === '.txt' || ext === '.csv' || ext === '.md'))) {
    if (bytes.includes(0)) {
      throw new ApiError(415, 'INVALID_FILE', 'The text file appears to contain binary data.');
    }
    const text = bytes.toString('utf8').trim();
    if (!text) {
      throw new ApiError(415, 'INVALID_FILE', 'The uploaded text file is empty.');
    }
    return {
      kind: 'text',
      attachmentKind: 'document',
      mime: mime && textMimes.has(mime) ? mime : 'text/plain',
      text: text.slice(0, maxExtractedTextChars),
    };
  }

  throw new ApiError(415, 'UNSUPPORTED_FILE', 'Choose a JPEG, PNG, WebP, PDF, DOCX, TXT, or CSV file.');
}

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
