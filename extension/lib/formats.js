// On-device format checks. They run in the page while the person types and never send anything anywhere.

/** @typedef {'nic' | 'phone' | 'date' | 'postal_code' | 'email' | 'full_name'} CheckedKind */
/** @typedef {{ kind: CheckedKind, severity: 'error' | 'warning' }} FormatProblem */

export const checkedKinds = /** @type {const} */ (['nic', 'phone', 'date', 'postal_code', 'email', 'full_name']);

const patterns = {
  nic: /^\d{9}[VvXx]$|^\d{12}$/,
  phone: /^0\d{9}$|^\+94\d{9}$/,
  postal_code: /^\d{5}$/,
  email: /^[^\s@]+@[^\s@.]+(\.[^\s@.]+)+$/,
};

/**
 * True when `value` is a real calendar date written as YYYY-MM-DD (or with / or .),
 * or as DD-MM-YYYY / DD/MM/YYYY / DD.MM.YYYY.
 * @param {string} value
 */
export function isValidCalendarDate(value) {
  const text = String(value).trim();
  let year, month, day;
  let match = /^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})$/.exec(text);
  if (match) [, year, month, day] = match.map(Number);
  else {
    match = /^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})$/.exec(text);
    if (!match) return false;
    [, day, month, year] = match.map(Number);
  }
  if (year < 1900 || year > 2100 || month < 1 || month > 12 || day < 1) return false;
  const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();
  return day <= daysInMonth;
}

/**
 * Checks one value. Returns null when it looks right (or is empty, or the kind has no check).
 * @param {string} kind
 * @param {string} value
 * @returns {FormatProblem | null}
 */
export function checkFormat(kind, value) {
  const text = String(value ?? '').trim();
  if (!text) return null;
  switch (kind) {
    case 'nic':
    case 'phone':
    case 'postal_code':
    case 'email':
      return patterns[kind].test(text) ? null : { kind, severity: 'error' };
    case 'date':
      return isValidCalendarDate(text) ? null : { kind, severity: 'error' };
    case 'full_name':
      return /\d/.test(text) ? { kind, severity: 'warning' } : null;
    default:
      return null;
  }
}

/**
 * A local guess of the field kind from its label and input type, used before (or without) the server's guidance.
 * @param {string} label
 * @param {string} [type]
 * @returns {string}
 */
export function guessKind(label, type = 'text') {
  if (type === 'email') return 'email';
  if (type === 'tel') return 'phone';
  if (type === 'date') return 'date';
  const text = String(label ?? '').toLowerCase();
  if (/\bnic\b|identity card|national id|ජාතික හැඳුනුම්|හැඳුනුම්පත් අංක|அடையாள அட்டை/u.test(text)) return 'nic';
  if (/e-?mail|විද්‍යුත් තැපෑල|மின்னஞ்சல்/u.test(text)) return 'email';
  if (/phone|mobile|telephone|\btel\b|contact number|දුරකථන|தொலைபேசி|கைபேசி/u.test(text)) return 'phone';
  if (/postal code|post code|postcode|zip|තැපැල් කේත|அஞ்சல் குறியீடு/u.test(text)) return 'postal_code';
  if (/date of birth|\bdob\b|birth date|\bdate\b|උපන් දිනය|දිනය|பிறந்த திகதி|திகதி/u.test(text)) return 'date';
  if (/full name|name in full|surname|\bname\b|සම්පූර්ණ නම|නම|முழுப் பெயர்|பெயர்/u.test(text)) return 'full_name';
  return 'text';
}
