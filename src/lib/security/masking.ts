const ALLOWED_MIME_TYPES = new Set([
  'application/pdf',
  'image/jpeg',
  'image/jpg',
  'image/png',
]);

const ALLOWED_EXTENSIONS = ['.pdf', '.jpg', '.jpeg', '.png'];
export const MAX_FILE_SIZE_BYTES = 10 * 1024 * 1024; // 10 MB

/**
 * Masks sensitive Sri Lankan NIC or document identification numbers
 * so full values are never displayed on summary cards or dashboards.
 */
export function maskIdNumber(raw: string): string {
  const cleaned = raw.trim();
  if (!cleaned) return '';
  if (cleaned.length <= 4) {
    return '••••';
  }
  if (cleaned.length <= 7) {
    return `${cleaned.slice(0, 2)}${'•'.repeat(cleaned.length - 3)}${cleaned.slice(-1)}`;
  }
  const prefix = cleaned.slice(0, 4);
  const suffix = cleaned.slice(-4);
  const hiddenCount = Math.max(4, cleaned.length - 8);
  return `${prefix}${'•'.repeat(hiddenCount)}${suffix}`;
}

/**
 * Sanitizes citizen-provided text against basic markup injection and control characters.
 */
export function sanitizeUserText(input: string, maxLength = 2000): string {
  return input
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
    .replace(/[<>]/g, '')
    .trim()
    .slice(0, maxLength);
}

/**
 * Validates file type and size before client preview or simulated analysis.
 */
export function validateUploadFile(file: {
  name: string;
  size: number;
  type: string;
}): { valid: boolean; error?: string } {
  const lowerName = file.name.toLowerCase();
  const hasValidExt = ALLOWED_EXTENSIONS.some((ext) => lowerName.endsWith(ext));
  const hasValidMime = file.type ? ALLOWED_MIME_TYPES.has(file.type.toLowerCase()) : hasValidExt;

  if (!hasValidExt || !hasValidMime) {
    return {
      valid: false,
      error: 'Unsupported file format. Please upload PDF, JPG, JPEG, or PNG files only.',
    };
  }
  if (file.size <= 0) {
    return {
      valid: false,
      error: 'Selected file appears to be empty.',
    };
  }
  if (file.size > MAX_FILE_SIZE_BYTES) {
    return {
      valid: false,
      error: 'File exceeds the 10 MB size limit. Please upload a smaller scan or photo.',
    };
  }
  return { valid: true };
}
