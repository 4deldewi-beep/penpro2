import type { BuyerFormInput } from './types.ts';

const CONTROL_CHARS_RE = /[\u0000-\u001F\u007F]/g;
const UNSAFE_HTML_CHARS_RE = /[<>"`]/g;
const SCRIPT_URI_RE = /(javascript:|data:|vbscript:)/gi;

export const FULL_NAME_REGEX = /^[a-zA-Z\u00C0-\u024F\s'.-]{2,80}$/;
export const EMAIL_REGEX = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;
export const WHATSAPP_DIGITS_REGEX = /^\d{9,15}$/;
export const IDENTITY_DIGITS_REGEX = /^\d{8,16}$/;
export const SESSION_ID_REGEX = /^[a-zA-Z0-9_-]{16,64}$/;
export const SEAT_ID_REGEX = /^[A-G](?:[1-9]|10)$/;
export const BOOKING_CODE_REGEX = /^TKT-[A-Z0-9]{4}-[A-Z0-9]{3}$/;

export function sanitizePlainText(input: unknown, maxLength = 120): string {
  if (typeof input !== 'string') return '';
  return input
    .replace(CONTROL_CHARS_RE, '')
    .replace(UNSAFE_HTML_CHARS_RE, '')
    .replace(SCRIPT_URI_RE, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxLength);
}

export function sanitizeDigitsOnly(input: unknown, maxLength = 16): string {
  if (typeof input !== 'string') return '';
  return input.replace(/\D/g, '').slice(0, maxLength);
}

export function maskIdentityNumber(digits: string): string {
  const clean = sanitizeDigitsOnly(digits, 16);
  if (clean.length < 4) return '••••';
  return `•••• •••• ${clean.slice(-4)}`;
}

export interface BuyerValidationResult {
  valid: boolean;
  errors: Partial<Record<keyof BuyerFormInput, string>>;
  sanitized: BuyerFormInput;
}

export function validateAndSanitizeBuyerInput(
  raw: Partial<BuyerFormInput> | null | undefined,
): BuyerValidationResult {
  const fullName = sanitizePlainText(raw?.fullName ?? '', 80);
  const email = sanitizePlainText(raw?.email ?? '', 120).toLowerCase();
  const rawWhatsapp = typeof raw?.whatsapp === 'string' ? raw.whatsapp.trim() : '';
  const rawIdentity = typeof raw?.identityNumber === 'string' ? raw.identityNumber.trim() : '';

  const errors: Partial<Record<keyof BuyerFormInput, string>> = {};

  if (!fullName || !FULL_NAME_REGEX.test(fullName)) {
    errors.fullName = 'Enter a valid full name (2–80 letters, spaces, dots, or hyphens).';
  }

  if (!email || email.length > 120 || !EMAIL_REGEX.test(email)) {
    errors.email = 'Enter a valid email address (e.g. name@example.com).';
  }

  if (!WHATSAPP_DIGITS_REGEX.test(rawWhatsapp)) {
    errors.whatsapp = 'WhatsApp number must contain digits only (9–15 digits, e.g. 081234567890).';
  }

  if (!IDENTITY_DIGITS_REGEX.test(rawIdentity)) {
    errors.identityNumber = 'NIK / Student ID must contain digits only (8–16 digits).';
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
    sanitized: {
      fullName,
      email,
      whatsapp: sanitizeDigitsOnly(rawWhatsapp, 15),
      identityNumber: sanitizeDigitsOnly(rawIdentity, 16),
    },
  };
}
