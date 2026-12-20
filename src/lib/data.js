// Client for the Anobyt data service (data.anobyt.in): website content, plans, the student
// dashboard, activity, requests, subscriptions and payments, learning, tests, problems, and
// the mentor and admin areas. Field names follow anobyt-all-services.postman_collection.json.
//
// - Every call sends `Authorization: Bearer <access token>` from the auth service (auth.js)
//   when someone is signed in. Public endpoints work without it.
// - A 401 refreshes the tokens once and repeats the call once. Calls that fail together share
//   one refresh (auth.js), because a refresh token works a single time.
// - Errors come as { status, error, message, fieldErrors } and are thrown as DataError.
// - Lists come as { items, page, size, totalItems, totalPages }; some short lists are arrays.
//
// The service only allows https://anobyt.in and https://www.anobyt.in (CORS). Everywhere else
// (npm run dev, branch deploys) calls go through the same-origin /data-api proxy.

import { useCallback, useEffect, useState } from "react";
import { currentAccessToken, forceRefresh, getAccessToken, hasSession } from "./auth";

const PROD_HOSTS = ["anobyt.in", "www.anobyt.in"];
const ORIGIN =
  import.meta.env.VITE_DATA_URL ||
  (typeof window !== "undefined" && PROD_HOSTS.includes(window.location.hostname) ? "https://data.anobyt.in" : "/data-api");
const BASE = ORIGIN + "/api/v1";

/** What the UI does with an error code (see the frontend task). */
export const UPGRADE_CODES = new Set(["NO_ACTIVE_SUBSCRIPTION", "FEATURE_NOT_INCLUDED"]);
export const SOON_CODES = new Set(["PLAN_NOT_PURCHASABLE", "PAYMENTS_UNAVAILABLE"]);
export const RELOAD_CODES = new Set(["SLOT_NOT_AVAILABLE", "WORKSHOP_FULL", "BATCH_NOT_OPEN"]);

export class DataError extends Error {
  constructor(status, body) {
    const msg =
      status === 429
        ? "Too many requests, please wait a moment."
        : SOON_CODES.has(body?.error)
          ? "Coming soon: buying plans opens shortly."
          : body?.message || (status === 0 ? "Could not reach Anobyt. Check your connection and try again." : status >= 500 ? "The server had a problem. Please try again." : `Request failed (${status}).`);
    super(msg);
    this.status = status;
    this.code = body?.error || "";
    this.fieldErrors = body?.fieldErrors || {};
  }
  get needsPlan() {
    return UPGRADE_CODES.has(this.code);
  }
  get comingSoon() {
    return SOON_CODES.has(this.code);
  }
}

const qs = (query) => {
  if (!query) return "";
  const p = new URLSearchParams();
  for (const [k, v] of Object.entries(query)) if (v !== undefined && v !== null && v !== "") p.set(k, v);
  const s = p.toString();
  return s ? "?" + s : "";
};

async function send(base, path, { method, body, query, token, form }) {
  const headers = { Accept: "application/json" };
  if (token) headers.Authorization = `Bearer ${token}`;
  if (body !== undefined && !form) headers["Content-Type"] = "application/json";
  let res;
  try {
    res = await fetch(base + path + qs(query), { method, headers, body: form || (body === undefined ? undefined : JSON.stringify(body)) });
  } catch {
    throw new DataError(0, null);
  }
  const data = res.status === 204 ? null : await res.json().catch(() => null);
  if (!res.ok) throw new DataError(res.status, data);
  return data;
}

/** A function that calls one service. The assessment service (assessments.js) uses it too. */
export const createClient = (base) => async (path, { method = "GET", body, query, form, auth = true } = {}) => {
  const token = auth && hasSession() ? await getAccessToken() : null;
  try {
    return await send(base, path, { method, body, query, form, token });
  } catch (e) {
    // An admin who lost the role: let the admin area refresh the token and close itself.
    if (e.status === 403 && path.startsWith("/admin/") && typeof window !== "undefined") window.dispatchEvent(new Event("anobyt:admin-forbidden"));
    if (e.status !== 401 || !token) throw e;
    // Refresh once, unless another call already did while this one was running.
    if (currentAccessToken() === token) await forceRefresh().catch(() => {});
    const fresh = currentAccessToken();
    if (!fresh) throw e;
    return send(base, path, { method, body, query, form, token: fresh });
  }
};

/**
 * Calls the data service. `path` starts after /api/v1, e.g. "/plans".
 * Options: { method, body, query, form, auth }.
 */
export const data = createClient(BASE);

export const get = (path, query) => data(path, { query });
export const post = (path, body) => data(path, { method: "POST", body: body ?? {} });
export const put = (path, body) => data(path, { method: "PUT", body: body ?? {} });
export const del = (path) => data(path, { method: "DELETE" });

/** Items of a paged list or a plain array. */
export const itemsOf = (r) => (Array.isArray(r) ? r : r?.items || []);

/**
 * Loads `path` (null skips loading). Returns { data, error, loading, reload }.
 * `query` is compared by value, so an inline object is fine.
 */
export const useData = (path, query) => useRequest(data, path, query);

/** The same for another service: `request` comes from createClient. */
export function useRequest(request, path, query) {
  const key = path ? path + qs(query) : null;
  const [state, setState] = useState({ data: null, error: null, loading: !!key });
  const [bump, setBump] = useState(0);
  const reload = useCallback(() => setBump((n) => n + 1), []);
  useEffect(() => {
    if (!key) {
      setState({ data: null, error: null, loading: false });
      return;
    }
    let on = true;
    setState((s) => ({ ...s, loading: true, error: null }));
    request(key).then(
      (d) => on && setState({ data: d, error: null, loading: false }),
      (e) => on && setState({ data: null, error: e, loading: false }),
    );
    return () => {
      on = false;
    };
  }, [request, key, bump]);
  return { ...state, reload };
}

// ---- Formatting (times are UTC; show them in the user's time zone) ----

export const fmtDay = (ts) => (ts ? new Date(ts).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" }) : "—");
export const fmtWhen = (ts) => (ts ? new Date(ts).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" }) : "—");
/** Shows an amount the server calculated. Never calculate prices here. */
export const money = (n, currency = "INR") =>
  n === undefined || n === null ? "—" : Number(n).toLocaleString("en-IN", { style: "currency", currency, maximumFractionDigits: 2 });
/** "SINGLE_CHOICE" -> "Single choice" */
export const label = (s) => (s ? String(s).charAt(0) + String(s).slice(1).toLowerCase().replace(/_/g, " ") : "");

/** A plan can be bought only when the server says so and it has a price. */
export const canBuy = (plan) => !!plan?.purchasable && Number(plan.effectivePrice) > 0;

// ---- Coding problems ----
export const DIFFS = ["EASY", "MEDIUM", "HARD"];
export const diffClass = (d) => (d === "EASY" ? "free" : d === "MEDIUM" ? "med" : "adv");
