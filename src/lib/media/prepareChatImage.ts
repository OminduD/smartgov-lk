const MAX_EDGE_PX = 1400;
const JPEG_QUALITY = 0.85;
const MAX_UPLOAD_BYTES = 4 * 1024 * 1024;
const ALLOWED_IMAGE_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);
const ALLOWED_DOCUMENT_TYPES = new Set([
  'application/pdf',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'text/plain',
  'text/csv',
  'text/markdown',
]);
const ALLOWED_EXTENSIONS = new Set(['.jpg', '.jpeg', '.png', '.webp', '.pdf', '.docx', '.txt', '.csv', '.md']);

export const CHAT_ATTACHMENT_ACCEPT =
  'image/jpeg,image/png,image/webp,application/pdf,.pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,.docx,text/plain,.txt,text/csv,.csv,.md';

function getFileExtension(fileName: string): string {
  return fileName.trim().toLowerCase().match(/\.[a-z0-9]+$/)?.[0] ?? '';
}

export function isImageAttachmentFile(file: File): boolean {
  if (ALLOWED_IMAGE_TYPES.has(file.type)) return true;
  if (!file.type) {
    return ['.jpg', '.jpeg', '.png', '.webp'].includes(getFileExtension(file.name));
  }
  return false;
}

export function isSupportedChatFile(file: File): boolean {
  if (ALLOWED_IMAGE_TYPES.has(file.type) || ALLOWED_DOCUMENT_TYPES.has(file.type)) {
    return true;
  }
  return ALLOWED_EXTENSIONS.has(getFileExtension(file.name));
}

/**
 * Downscales large images on the client to stay fast and low-token for Gemini free-tier uploads.
 * Falls back to the original file if resizing fails or isn't needed.
 */
export async function prepareChatImage(file: File): Promise<Blob> {
  if (!isImageAttachmentFile(file)) {
    throw new Error('Choose a JPEG, PNG, or WebP image.');
  }
  if (typeof document === 'undefined' || typeof createImageBitmap === 'undefined') {
    if (file.size > MAX_UPLOAD_BYTES) throw new Error('Choose an image up to 4 MiB.');
    return file;
  }
  try {
    const bitmap = await createImageBitmap(file);
    try {
      const longest = Math.max(bitmap.width, bitmap.height);
      const needsResize = longest > MAX_EDGE_PX || file.size > 1_200_000;
      if (!needsResize) {
        return file;
      }
      const scale = longest > MAX_EDGE_PX ? MAX_EDGE_PX / longest : 1;
      const width = Math.max(1, Math.round(bitmap.width * scale));
      const height = Math.max(1, Math.round(bitmap.height * scale));
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      if (!ctx) return file;
      ctx.drawImage(bitmap, 0, 0, width, height);
      const targetMime = file.type === 'image/png' && file.size <= 1_500_000 ? 'image/png' : 'image/jpeg';
      const blob = await new Promise<Blob | null>((resolve) =>
        canvas.toBlob((result) => resolve(result), targetMime, JPEG_QUALITY)
      );
      if (blob && blob.size > 0 && blob.size <= MAX_UPLOAD_BYTES) {
        return blob;
      }
      if (file.size <= MAX_UPLOAD_BYTES) return file;
      throw new Error('Choose an image up to 4 MiB.');
    } finally {
      bitmap.close();
    }
  } catch (error) {
    if (error instanceof Error && /4 MiB/.test(error.message)) throw error;
    if (file.size > MAX_UPLOAD_BYTES) throw new Error('Choose an image up to 4 MiB.');
    return file;
  }
}

/** Validates and prepares an image or document (PDF, DOCX, TXT, CSV, MD) for background extraction. */
export async function prepareChatAttachment(file: File): Promise<{ blob: Blob; kind: 'image' | 'document' }> {
  if (!isSupportedChatFile(file)) {
    throw new Error('Choose a JPEG, PNG, WebP, PDF, DOCX, TXT, or CSV file.');
  }
  if (isImageAttachmentFile(file)) {
    return { blob: await prepareChatImage(file), kind: 'image' };
  }
  if (file.size > MAX_UPLOAD_BYTES) {
    throw new Error('Choose a file up to 4 MiB.');
  }
  return { blob: file, kind: 'document' };
}
