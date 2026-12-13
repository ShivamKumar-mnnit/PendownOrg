// Client for the Anobyt Machine Token Service (auth.anobyt.in), the only sign-in for the site.
//
// - Access token: kept in memory only, valid 15 minutes. Sent as `Authorization: <token>`.
// - Refresh token: kept in localStorage so people stay signed in (30 days). It ROTATES: every
//   refresh returns a new one and the old one stops working. Re-using an old one ends the
//   session, so refreshes are serialised across tabs (navigator.locks) and always read the
//   latest stored token.
//
// The service only allows https://anobyt.in and https://www.anobyt.in (CORS). Everywhere else
// (npm run dev, previews) requests go through the same-origin /auth-api proxy in vite.config.js.
// Google / GitHub sign-in is a full-page redirect, so it always uses the real origin.

const PROD_HOSTS = ["anobyt.in", "www.anobyt.in"];
export const AUTH_ORIGIN = "https://auth.anobyt.in";
const API =
  import.meta.env.VITE_AUTH_API_URL ||
  (typeof window !== "undefined" && PROD_HOSTS.includes(window.location.hostname) ? AUTH_ORIGIN : "/auth-api");
const RT_KEY = "anobyt_refresh_token";

// Tokens from the old data-service sign-in no longer work; drop them.
try {
  localStorage.removeItem("anobyt_ds_token");
  localStorage.removeItem("anobyt_user_token");
} catch {
  /* storage blocked */
}

let accessToken = null;
let accessExp = 0;
let refreshing = null;
const subs = new Set();

const readRT = () => {
  try {
    return localStorage.getItem(RT_KEY) || "";
  } catch {
    return memoryRT;
  }
};
let memoryRT = "";
const writeRT = (v) => {
  memoryRT = v || "";
  try {
    if (v) localStorage.setItem(RT_KEY, v);
    else localStorage.removeItem(RT_KEY);
  } catch {
    /* signed in for this page only */
  }
};

/** Called with the user on sign-in and with null on sign-out (including a failed refresh). */
export const onAuthChange = (fn) => (subs.add(fn), () => subs.delete(fn));
const emit = (user) => subs.forEach((f) => f(user));

function saveSession(r) {
  accessToken = r.accessToken;
  accessExp = Date.now() + (r.expiresIn || 900) * 1000;
  writeRT(r.refreshToken); // always replace: refresh tokens rotate
  emit(r.user || null);
  return r;
}

export function clearSession() {
  const had = accessToken || readRT();
  accessToken = null;
  accessExp = 0;
  writeRT("");
  if (had) emit(null);
}

/** True when a refresh token is stored, i.e. the visitor may still be signed in. */
export const hasSession = () => !!readRT();
/** The current access token if it is still fresh, else null (no network call). */
export const currentAccessToken = () => (accessToken && Date.now() < accessExp - 10_000 ? accessToken : null);

// ---- Errors ----

const MESSAGES = {
  EMAIL_ALREADY_REGISTERED: "An account with this email already exists. Sign in instead.",
  OTP_COOLDOWN: "Please wait a minute before asking for another code.",
  INVALID_OTP: "That code is incorrect.",
  OTP_EXPIRED: "That code has expired. Ask for a new one.",
  OTP_ATTEMPTS_EXCEEDED: "Too many wrong attempts. Ask for a new code.",
  SIGNUP_NOT_FOUND: "Your sign-up expired. Please start again.",
  SIGNUP_EXPIRED: "Your sign-up expired. Please start again.",
  INVALID_CREDENTIALS: "Incorrect email or password.",
  ACCOUNT_DISABLED: "This account is disabled. Contact support.",
  INVALID_RESET_TOKEN: "This reset session expired. Please start again.",
  INVALID_LOGIN_CODE: "Sign-in expired. Please try again.",
  PROVIDER_NOT_CONFIGURED: "This sign-in option is temporarily unavailable.",
  INTERNAL_ERROR: "Something went wrong. Please try again.",
};

export class AuthError extends Error {
  constructor(status, body) {
    super(MESSAGES[body?.error] || body?.message || (status >= 500 ? "The sign-in server had a problem. Please try again." : `Request failed (${status}).`));
    this.status = status;
    this.code = body?.error || "";
    this.fieldErrors = body?.fieldErrors || {};
  }
}

async function call(path, { method = "GET", body, token } = {}) {
  const headers = {};
  if (body !== undefined) headers["Content-Type"] = "application/json";
  if (token) headers.Authorization = token;
  let res;
  try {
    res = await fetch(API + path, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
  } catch {
    throw new AuthError(0, { message: "Could not reach the sign-in server. Check your connection and try again." });
  }
  const data = res.status === 204 ? null : await res.json().catch(() => null);
  if (!res.ok) throw new AuthError(res.status, data);
  return data;
}

// ---- Refresh ----

async function doRefresh() {
  const rt = readRT();
  if (!rt) throw new AuthError(401, { error: "NOT_LOGGED_IN", message: "Please sign in." });
  try {
    return saveSession(await call("/api/v1/auth/token/refresh", { method: "POST", body: { refreshToken: rt } }));
  } catch (e) {
    // Only a rejected token ends the session; a network blip keeps it for the next try.
    if (e.status === 401 || e.status === 400) clearSession();
    throw e;
  }
}

/** One refresh at a time, in this tab (shared promise) and across tabs (Web Locks). */
function refresh() {
  if (!refreshing) {
    const run = navigator.locks?.request ? () => navigator.locks.request("anobyt-auth-refresh", doRefresh) : doRefresh;
    refreshing = run().finally(() => (refreshing = null));
  }
  return refreshing;
}

/**
 * Gets new tokens now, e.g. after a 401 or when a role changed. Calls made at the same time
 * share one refresh: a refresh token works once, and reusing it ends the session.
 */
export const forceRefresh = () => refresh();

/** A valid access token, refreshing it first when needed. Null when signed out. */
export async function getAccessToken() {
  if (currentAccessToken()) return accessToken;
  if (!hasSession()) return null;
  try {
    await refresh();
    return accessToken;
  } catch {
    return null;
  }
}

/** Authenticated JSON call to the auth service; refreshes once on 401 and retries. */
async function authed(path, method = "GET", body) {
  const token = await getAccessToken();
  if (!token) throw new AuthError(401, { error: "NOT_LOGGED_IN", message: "Please sign in." });
  try {
    return await call(path, { method, body, token });
  } catch (e) {
    if (e.status !== 401) throw e;
    await refresh();
    return call(path, { method, body, token: accessToken });
  }
}

const post = (path, body) => call(path, { method: "POST", body });

// ---- API ----

export const auth = {
  // Sign up: details -> emailed code -> verified account, signed in.
  signup: (name, email, password, confirmPassword) => post("/api/v1/auth/signup", { name, email, password, confirmPassword }),
  resendSignupOtp: (email) => post("/api/v1/auth/signup/resend-otp", { email }),
  verifySignup: (email, otp) => post("/api/v1/auth/signup/verify", { email, otp }).then(saveSession),

  // Sign in
  loginWithPassword: (email, password) => post("/api/v1/auth/login/password", { email, password }).then(saveSession),
  requestLoginOtp: (email) => post("/api/v1/auth/login/otp/request", { email }),
  verifyLoginOtp: (email, otp) => post("/api/v1/auth/login/otp/verify", { email, otp }).then(saveSession),

  // Forgot / set password
  forgotPassword: (email) => post("/api/v1/auth/password/forgot", { email }),
  verifyResetOtp: (email, otp) => post("/api/v1/auth/password/forgot/verify", { email, otp }), // { resetToken, expiresIn }
  resetPassword: (resetToken, newPassword, confirmPassword) => post("/api/v1/auth/password/reset", { resetToken, newPassword, confirmPassword }),

  // Google / GitHub
  oauthUrl: (provider) => `${AUTH_ORIGIN}/api/v1/auth/oauth2/${provider}/authorize`,
  exchangeOAuthCode: (code) => post("/api/v1/auth/oauth2/exchange", { code }).then(saveSession),
  linkProvider: async (provider) => {
    const { authorizationUrl } = await authed(`/api/v1/auth/oauth2/${provider}/link`, "POST");
    window.location.href = authorizationUrl;
  },

  // Session
  restoreSession: () => refresh(),
  me: () => authed("/api/v1/users/me"),
  logout: async () => {
    const rt = readRT();
    clearSession();
    if (rt) await post("/api/v1/auth/logout", { refreshToken: rt }).catch(() => {});
  },
  /** Super admin only: { role: "ADMIN" } or { role: "USER" }. SUPER_ADMIN is set in the database. */
  setRole: (userId, role) => authed(`/api/v1/admin/users/${encodeURIComponent(userId)}/role`, "PUT", { role }),
  logoutAll: async () => {
    await authed("/api/v1/auth/logout-all", "POST");
    clearSession();
  },
};

// ---- Password rules (same as the server) ----

export const PASSWORD_RULES = [
  ["8 to 128 characters", (p) => p.length >= 8 && p.length <= 128],
  ["An upper-case letter", (p) => /[A-Z]/.test(p)],
  ["A lower-case letter", (p) => /[a-z]/.test(p)],
  ["A number", (p) => /\d/.test(p)],
  ["A special character", (p) => /[^A-Za-z0-9\s]/.test(p)],
  ["No space at the start or end", (p) => p.length > 0 && p === p.trim()],
];
export const passwordOk = (p) => PASSWORD_RULES.every(([, ok]) => ok(p));
