// The signed-in account. Sign-in happens only on the Anobyt Machine Token Service
// (src/lib/auth.js, auth.anobyt.in). Its access token is what every Anobyt API gets: the
// data service (Authorization) and the site's own /api functions (x-user-token).
// Every page reads the account through useAccount().

import { useEffect, useState, useSyncExternalStore } from "react";
import { call } from "./testsApi";
import { auth, currentAccessToken, hasSession, onAuthChange } from "./auth";

const enc = encodeURIComponent;

export const getUserToken = () => currentAccessToken() || "";
export const userHeaders = () => (currentAccessToken() ? { "x-user-token": currentAccessToken() } : {});
const authed = (path, opts = {}) => call(path, { ...opts, headers: { ...userHeaders(), ...opts.headers } });

// ---- Shared account state (one fetch per page load, all components stay in sync) ----

// user: the auth-service profile, plus the purchases record's grants/progress when linked.
// Roles come only from the auth service (the data service is being retired).
let state = { user: null, features: null, loaded: false };
const subs = new Set();
function setState(next) {
  state = { ...state, ...next, loaded: true };
  subs.forEach((f) => f(state));
}

/** "ROLE_SUPER_ADMIN", "super_admin", "SUPERADMIN" -> "SUPERADMIN". */
const normRole = (r) => String(r || "").toUpperCase().replace(/^ROLE_/, "").replace(/[_\s-]/g, "");

/** Role used for routing: SUPERADMIN (admin panel), ADMIN (trainer) or STUDENT (everyone else). */
function roleOf(roles) {
  const set = new Set(roles.map(normRole));
  if (set.has("SUPERADMIN")) return "SUPERADMIN";
  if (set.has("ADMIN")) return "ADMIN";
  return "STUDENT";
}

/** Auth-service user + purchases record -> the shape the pages use. */
function merge(me, local) {
  if (!me) return null;
  const roles = me.roles || [];
  return {
    ...(local || {}),
    id: me.id,
    authId: me.id,
    name: me.name || me.email,
    email: me.email,
    emailVerified: me.emailVerified !== false,
    hasPassword: me.hasPassword,
    linkedProviders: me.linkedProviders || [],
    createdAt: me.createdAt,
    roles,
    role: roleOf(roles),
    grants: local?.grants || [],
    progress: local?.progress,
  };
}

/** Purchases / premium features linked to the account (the site's /api functions). */
const loadFeatures = () => authed("/api/auth/me").catch(() => null);

let loading = null;
export function refreshAccount() {
  if (!hasSession()) {
    setState({ user: null, features: null });
    return Promise.resolve(state);
  }
  loading = auth.me().then(
    async (me) => {
      const local = await loadFeatures();
      setState({ user: merge(me, local?.user), features: local?.features || null });
    },
    () => setState({ user: null, features: null }),
  );
  return loading.then(() => state);
}
// Signed out anywhere (logout, a refresh token that stopped working): clear the account.
onAuthChange((u) => {
  if (!u) setState({ user: null, features: null });
});

const subscribe = (f) => {
  subs.add(f);
  if (!state.loaded && !loading) refreshAccount();
  return () => subs.delete(f);
};
const snapshot = () => state;

export function useAccount() {
  return useSyncExternalStore(subscribe, snapshot);
}

/** After any successful sign-in: load the full account and return it. */
async function signedIn(r) {
  setState({ user: merge(r.user, null), features: null });
  await refreshAccount();
  return state.user;
}
export const loginWithPassword = (email, password) => auth.loginWithPassword(email, password).then(signedIn);
export const verifyLoginOtp = (email, otp) => auth.verifyLoginOtp(email, otp).then(signedIn);
export const verifySignup = (email, otp) => auth.verifySignup(email, otp).then(signedIn);
export const exchangeOAuthCode = (code) => auth.exchangeOAuthCode(code).then(signedIn);

export async function logout(everywhere = false) {
  if (everywhere) await auth.logoutAll().catch(() => auth.logout());
  else await auth.logout();
  setState({ user: null, features: null });
}
export const syncSolved = (ids) => (hasSession() ? authed("/api/auth/progress", { method: "PUT", body: { solved: ids } }).catch(() => null) : Promise.resolve(null));
export const myPayments = () => authed("/api/pay/mine").then((d) => d.payments);

// ---- Payments ----

let payConfig = null;
export const getPayConfig = (fresh = false) => {
  if (!payConfig || fresh) payConfig = call("/api/pay/config").catch((e) => ((payConfig = null), Promise.reject(e)));
  return payConfig;
};

export function usePayConfig() {
  const [cfg, setCfg] = useState(null);
  useEffect(() => {
    let on = true;
    getPayConfig().then(
      (c) => on && setCfg(c),
      () => on && setCfg({ features: {}, razorpay: null, upi: null, offline: true }),
    );
    return () => {
      on = false;
    };
  }, []);
  return cfg;
}

function loadRazorpay() {
  if (window.Razorpay) return Promise.resolve();
  return new Promise((resolve, reject) => {
    const s = document.createElement("script");
    s.src = "https://checkout.razorpay.com/v1/checkout.js";
    s.onload = resolve;
    s.onerror = () => reject(new Error("Could not load the payment window. Check your connection."));
    document.body.appendChild(s);
  });
}

/**
 * Opens Razorpay checkout for an item ({type:"feature", id} | {type:"course", id} |
 * {type:"module", courseId, moduleId}). Resolves with the verified payment, or
 * null when the student closes the window.
 */
export async function payWithRazorpay(item) {
  const order = await authed("/api/pay/order", { method: "POST", body: { item } });
  await loadRazorpay();
  return new Promise((resolve, reject) => {
    const rzp = new window.Razorpay({
      key: order.keyId,
      order_id: order.orderId,
      amount: order.amount,
      currency: order.currency,
      name: order.name,
      description: order.description,
      prefill: order.prefill,
      theme: { color: "#4f46e5" },
      handler: (r) =>
        authed("/api/pay/verify", { method: "POST", body: { orderId: r.razorpay_order_id, paymentId: r.razorpay_payment_id, signature: r.razorpay_signature } }).then(
          (d) => {
            refreshAccount().then(() => resolve(d.payment));
          },
          reject,
        ),
      modal: { ondismiss: () => resolve(null) },
    });
    rzp.on("payment.failed", (r) => reject(new Error(r.error?.description || "The payment failed. No money was taken, or it will be refunded by your bank.")));
    rzp.open();
  });
}

export const payManually = (item, utr) => authed("/api/pay/manual", { method: "POST", body: { item, utr } }).then((d) => d.payment);

export const rupees = (n) => "₹" + Number(n || 0).toLocaleString("en-IN", { maximumFractionDigits: 2 });
export const validity = (days) => (days ? (days % 365 === 0 ? `${days / 365} year${days > 365 ? "s" : ""}` : `${days} days`) : "lifetime");

// ---- Admin ----

const adm = (path, opts = {}) => call(path, { ...opts, admin: true });
export const adminAccess = () => adm("/api/manage/access");
export const saveAccess = (a) => adm("/api/manage/access", { method: "PUT", body: a }).then((d) => d.access);
export const adminPaySettings = () => adm("/api/manage/payment-settings");
export const savePaySettings = (s) => adm("/api/manage/payment-settings", { method: "PUT", body: s });
export const testPayAccount = (id) => adm(`/api/manage/payment-test/${enc(id)}`, { method: "POST", body: {} });
export const adminPayments = () => adm("/api/manage/payments").then((d) => d.payments);
export const decidePayment = (id, action) => adm(`/api/manage/payments/${enc(id)}`, { method: "PUT", body: { action } }).then((d) => d.payment);
export const adminUsers = () => adm("/api/manage/users").then((d) => d.users);
export const adminUser = (id) => adm(`/api/manage/users/${enc(id)}`);
export const adminCreateUser = (u) => adm("/api/manage/users", { method: "POST", body: u }).then((d) => d.user);
export const adminSaveUser = (id, u) => adm(`/api/manage/users/${enc(id)}`, { method: "PUT", body: u }).then((d) => d.user);
export const adminDeleteUser = (id) => adm(`/api/manage/users/${enc(id)}`, { method: "DELETE" });
export const adminRunner = () => adm("/api/manage/runner").then((d) => d.runner);
export const saveRunner = (r) => adm("/api/manage/runner", { method: "PUT", body: r }).then((d) => d.runner);
export const testRunner = (which = "") => adm(`/api/manage/runner/test${which ? "/" + which : ""}`, { method: "POST", body: {} }).then((d) => d.results);
