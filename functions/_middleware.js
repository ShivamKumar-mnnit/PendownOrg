// gov.anobyt.in: the same Pages project as anobyt.in, opening on the government exam page.
// The page is pre-built as /government-exams.html (scripts/prerender.mjs), so its HTML is
// served at the subdomain's root; React then renders it there too (App.jsx, isGovHost).
// public/_routes.json limits which paths run this, so static files never pay for a function call.

import { GOV_HOST } from "../src/lib/govExams.js";

export async function onRequest({ request, next, env }) {
  const url = new URL(request.url);
  if (url.hostname !== GOV_HOST) return next();
  if (url.pathname === "/") return env.ASSETS.fetch(new Request(new URL("/government-exams", url), request));
  // One address for the page on this host.
  if (url.pathname === "/government-exams") return Response.redirect(`https://${GOV_HOST}/${url.search}`, 301);
  return next();
}
