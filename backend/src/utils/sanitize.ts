/**
 * Secure input sanitization and validation utilities
 */

/**
 * Escapes HTML characters to prevent Cross-Site Scripting (XSS)
 */
export const escapeHTML = (str: string): string => {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#x27;')
    .replace(/\//g, '&#x2F;');
};

/**
 * Decodes legacy HTML entities (including double-escaped ones like &amp;amp;)
 */
export const decodeHTML = (str: string): string => {
  let prev = '';
  let current = str;
  let guard = 0;
  while (current !== prev && guard < 5) {
    prev = current;
    current = current
      .replace(/&amp;/gi, '&')
      .replace(/&lt;/gi, '<')
      .replace(/&gt;/gi, '>')
      .replace(/&quot;/gi, '"')
      .replace(/&#x27;|&#39;/gi, "'")
      .replace(/&#x2F;|&#47;/gi, '/');
    guard++;
  }
  return current;
};

/**
 * Ensures the input is a clean plain-text string for JSON/Firestore storage.
 * Prevents NoSQL object injection by coercing input to string and stripping control characters.
 * React JSX handles HTML output escaping automatically on render.
 */
export const sanitizeString = (input: any, maxLength = 1000): string => {
  if (input === undefined || input === null) return '';

  const raw = typeof input === 'object' ? '' : String(input);
  const cleaned = decodeHTML(raw.replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g, '')).trim();
  return cleaned.slice(0, maxLength);
};

/**
 * Validates and sanitizes email format
 */
export const sanitizeEmail = (input: any): string => {
  const str = sanitizeString(input, 254).toLowerCase();
  const emailRegex = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;
  return emailRegex.test(str) ? str : '';
};

/**
 * Sanitizes and validates a number (ensures it is positive and non-negative)
 * Prevents business logic flaws like negative values.
 */
export const sanitizePositiveNumber = (input: any, defaultValue = 0): number => {
  const num = Number(input);
  if (isNaN(num) || num < 0) {
    return defaultValue;
  }
  return num;
};

/**
 * Sanitizes a price string (coerces to number, keeps positive, formats back to string)
 */
export const sanitizePrice = (input: any, defaultValue = '0$'): string => {
  if (typeof input === 'string') {
    // Strip everything except numbers and decimal point
    const numericStr = input.replace(/[^0-9.]/g, '');
    const num = parseFloat(numericStr);
    if (isNaN(num) || num < 0) return defaultValue;
    return `${num}$`;
  }
  
  const num = Number(input);
  if (isNaN(num) || num < 0) return defaultValue;
  return `${num}$`;
};
