// A signed-in person's extra details (phone, organisation, city, role) and the requests they've
// sent (school workshop bookings, …). The auth service only stores name + email, and there is no
// other backend for this yet, so both live in this browser, keyed by the auth user id.
// Requests reach the Anobyt team over WhatsApp (src/lib/whatsapp.js).
//
// When a backend endpoint exists, swap read/write here for API calls; the hooks stay the same.

import { useEffect, useState } from "react";

const key = (uid, kind) => `anobyt_${kind}_${uid}`;
const subs = new Set();
const notify = () => subs.forEach((f) => f());

function read(uid, kind, fallback) {
  if (!uid) return fallback;
  try {
    const v = JSON.parse(localStorage.getItem(key(uid, kind)));
    return v ?? fallback;
  } catch {
    return fallback;
  }
}
function write(uid, kind, value) {
  if (!uid) return;
  try {
    localStorage.setItem(key(uid, kind), JSON.stringify(value));
  } catch {
    /* storage full or blocked: kept for this page only */
  }
  notify();
}

/** Re-renders when either store changes, in this tab or another one. */
function useStore(uid, kind, fallback) {
  const [v, setV] = useState(() => read(uid, kind, fallback));
  useEffect(() => {
    const update = () => setV(read(uid, kind, fallback));
    update();
    subs.add(update);
    const onStorage = (e) => e.key === key(uid, kind) && update();
    window.addEventListener("storage", onStorage);
    return () => {
      subs.delete(update);
      window.removeEventListener("storage", onStorage);
    };
    // fallback is a fresh literal each render; uid + kind identify the store
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [uid, kind]);
  return v;
}

const uidOf = (user) => user?.authId || user?.id || "";

// ---- Profile ----

export const EMPTY_PROFILE = { phone: "", organization: "", city: "", designation: "" };

export const getProfile = (user) => ({ ...EMPTY_PROFILE, ...read(uidOf(user), "profile", {}) });
export const useProfile = (user) => ({ ...EMPTY_PROFILE, ...useStore(uidOf(user), "profile", {}) });

/** Merges non-empty fields into the saved profile. */
export function saveProfile(user, patch) {
  const cur = getProfile(user);
  const next = { ...cur };
  for (const [k, v] of Object.entries(patch)) if (k in EMPTY_PROFILE && typeof v === "string") next[k] = v.trim();
  write(uidOf(user), "profile", next);
  return next;
}

// ---- Requests ----

export const getRequests = (user) => read(uidOf(user), "requests", []);
export const useRequests = (user) => useStore(uidOf(user), "requests", []);

/** Saves a request (newest first) and returns it. `kind`: "school" | …; `data`: the form fields. */
export function addRequest(user, kind, title, data) {
  const req = { id: `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`, kind, title, data, status: "sent", createdAt: new Date().toISOString() };
  write(uidOf(user), "requests", [req, ...getRequests(user)].slice(0, 100));
  return req;
}

export const REQUEST_KINDS = { school: "School workshop", college: "College workshop", govt: "Government exam workshop" };
