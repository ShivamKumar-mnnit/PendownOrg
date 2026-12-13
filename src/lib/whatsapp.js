// Central place for everything WhatsApp-related.
// Anobyt has no backend, so "sending" a WhatsApp message always means:
// build a wa.me link with the message pre-filled, open it, and let a human
// (student, college coordinator, or admin) press Send inside WhatsApp.

// Admin's WhatsApp number (digits only, with country code, no + or spaces).
export const ADMIN_WHATSAPP = "917060580713";
export const ADMIN_WHATSAPP_DISPLAY = "+91 70605 80713";

/**
 * Normalize a loosely-typed phone number into digits-only, assuming Indian
 * numbers when no country code is present (10-digit local numbers).
 */
export function normalizePhone(raw) {
  let digits = String(raw || "").replace(/\D/g, "");
  if (digits.length === 10) digits = "91" + digits;
  if (digits.length === 11 && digits.startsWith("0")) digits = "91" + digits.slice(1);
  return digits;
}

/**
 * Build a wa.me deep link with a pre-filled message.
 * @param {string} phoneDigits - digits-only phone number, with country code.
 * @param {string} message - the message text to pre-fill.
 */
export function buildWaLink(phoneDigits, message) {
  return `https://wa.me/${phoneDigits}?text=${encodeURIComponent(message)}`;
}

/** Shortcut for messages headed to the Anobyt admin number. */
export function buildAdminWaLink(message) {
  return buildWaLink(ADMIN_WHATSAPP, message);
}

/** Open a wa.me link in a new tab. Must be called from a user gesture (click/submit). */
export function openWhatsApp(link) {
  window.open(link, "_blank", "noopener,noreferrer");
}

// ---- E-mail, next to WhatsApp wherever people contact Anobyt ----

export const CONTACT_EMAIL = "anobyt@anobyt.in";

/** A mailto: link to Anobyt with subject and body filled in. */
export const buildMailLink = (subject, body = "") => `mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
