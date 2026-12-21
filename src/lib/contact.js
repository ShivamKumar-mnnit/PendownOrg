// How people reach Anobyt. Bookings and other asks are requests on the data service: they wait in the
// admin's Requests list, and when the super admin approves one the sender gets an e-mail from the
// team (anobyt@anobyt.in). Links go to the same address by e-mail.

import { data, post } from "./data";
import { hasSession } from "./auth";

export const CONTACT_EMAIL = "anobyt@anobyt.in";

/** A mailto: link to Anobyt with subject and body filled in. */
export const buildMailLink = (subject, body = "") => `mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;

/** Digits only, assuming an Indian number when there is no country code. */
export function normalizePhone(raw) {
  let digits = String(raw || "").replace(/\D/g, "");
  if (digits.length === 10) digits = "91" + digits;
  if (digits.length === 11 && digits.startsWith("0")) digits = "91" + digits.slice(1);
  return digits;
}

/**
 * Sends a request as the signed-in user. It shows under "Your requests" with its status (Pending,
 * Approved, Rejected) and in the admin's Requests list. Resolves with the request; throws an Error
 * with a message to show.
 */
export function sendRequest(title, lines) {
  const description = (Array.isArray(lines) ? lines.filter(Boolean).join("\n") : String(lines || "")).slice(0, 4000);
  return post("/requests", { type: "OTHER", title: String(title).trim().slice(0, 150), description: description || undefined });
}

/**
 * Sends a form to the Anobyt team, kept for the admins (no e-mail). `kind`: what it is for (school, booking, interview, question …);
 * `fields`: label → value, in the order of the form. Signed-in people are linked to their account
 * and need no e-mail field. Resolves with { id, emailed }; throws an Error with a message to show.
 */
export async function sendContact({ kind, subject, name, email, phone, fields, message, website }) {
  const body = {
    kind,
    subject: String(subject || "").slice(0, 150),
    name: String(name || "").trim().slice(0, 100),
    email: email?.trim() || undefined,
    phone: phone?.trim() || undefined,
    fields: Object.fromEntries(
      Object.entries(fields || {})
        .filter(([, v]) => v != null && String(v).trim())
        .map(([k, v]) => [k.slice(0, 60), String(v).trim().slice(0, 2000)]),
    ),
    message: message?.trim() || undefined,
    website: website || undefined,
  };
  if (hasSession()) {
    try {
      return await data("/contact/signed-in", { method: "POST", body });
    } catch (e) {
      // A session that can't be refreshed: send it without the account, if there is an e-mail to reply to.
      if (e?.status !== 401 || !body.email) throw e;
    }
  }
  return data("/contact", { method: "POST", body, auth: false });
}
