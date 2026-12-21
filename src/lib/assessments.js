// Client for the Anobyt assessment service (assessment.anobyt.in): timed assessments, taking them,
// scoring and analytics. The API is described in anobyt_assesement_service/docs/API.md.
// Sign-in, refreshing and errors work as for the data service (data.js).

import { useEffect, useMemo, useState } from "react";
import { createClient, useRequest } from "./data";

const PROD_HOSTS = ["anobyt.in", "www.anobyt.in"];
const ORIGIN =
  import.meta.env.VITE_ASSESSMENT_URL ||
  (typeof window !== "undefined" && PROD_HOSTS.includes(window.location.hostname) ? "https://assessment.anobyt.in" : "/assessment-api");

const request = createClient(ORIGIN + "/api/v1");

export const aget = (path, query) => request(path, { query });
export const apost = (path, body) => request(path, { method: "POST", body: body ?? {} });
export const aput = (path, body) => request(path, { method: "PUT", body: body ?? {} });
export const adel = (path) => request(path, { method: "DELETE" });
export const useAssess = (path, query) => useRequest(request, path, query);

/** The calls of a student for one assessment. `simulation`: an admin trying out their own test. */
export function entryApi(id, simulation = false) {
  const call = (method, path, body) => request(`/my/assessments/${encodeURIComponent(id)}${path}`, { method, body, query: simulation ? { simulation: true } : undefined });
  return {
    state: () => call("GET", ""),
    enroll: () => call("POST", "/enroll", {}),
    start: (form) => call("POST", "/start", form),
    reopen: () => call("POST", "/reopen", {}),
    continue: () => call("POST", "/continue", {}),
    save: (body) => call("PUT", "/answers", body),
    run: (body) => call("POST", "/run", body),
    exit: (sessionKey) => call("POST", "/exits", { sessionKey }),
    submit: (body) => call("POST", "/submit", body),
    feedback: (body) => call("PUT", "/feedback", body),
  };
}

// ---- Time ----

/**
 * The time on the server, updated every second. The clock of a computer can be wrong, and the
 * countdown has to end when the server opens or closes the test.
 */
export function useServerNow(serverTime) {
  const skew = useMemo(() => (serverTime ? new Date(serverTime).getTime() - Date.now() : 0), [serverTime]);
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);
  return now + skew;
}

export const ms = (iso) => new Date(iso).getTime();
const two = (n) => String(n).padStart(2, "0");

/** 93784000 -> "1d 02:03:04", 184000 -> "03:04" */
export function fmtCountdown(millis) {
  const s = Math.max(0, Math.ceil(millis / 1000));
  const d = Math.floor(s / 86400);
  const h = Math.floor((s % 86400) / 3600);
  const time = `${two(Math.floor((s % 3600) / 60))}:${two(s % 60)}`;
  return `${d ? `${d}d ` : ""}${d || h ? `${two(h)}:` : ""}${time}`;
}

/** 90 -> "1 h 30 min" */
export function fmtMinutes(min) {
  const h = Math.floor(min / 60);
  const m = min % 60;
  return [h && `${h} h`, (m || !h) && `${m} min`].filter(Boolean).join(" ");
}

/** 754 -> "12m 34s" */
export function fmtSeconds(sec) {
  if (sec === undefined || sec === null) return "—";
  const s = Math.round(sec);
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  return [h && `${h}h`, m && `${m}m`, !h && `${s % 60}s`].filter(Boolean).join(" ");
}

export const fmtTime = (iso) => new Date(iso).toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" });

/** Marks without needless decimals: 2 -> "2", 2.5 -> "2.5" */
export const num = (n) => (n === undefined || n === null ? "—" : String(Math.round(n * 100) / 100));
export const plural = (n, word) => `${n} ${word}${Number(n) === 1 ? "" : "s"}`;

/**
 * What a student can do with an assessment now. `entry` is missing when they are not enrolled.
 * kind: enroll, closed, enrolled, start, missed, continue, submitted
 */
export function nextStep(a, entry, now) {
  if (!entry) return now < ms(a.enrollEndsAt) ? { kind: "enroll", until: ms(a.enrollEndsAt) } : { kind: "closed" };
  if (entry.status === "IN_PROGRESS") return now < ms(entry.expiresAt) ? { kind: "continue", until: ms(entry.expiresAt) } : { kind: "submitted" };
  if (entry.status === "SUBMITTED") return entry.canContinue && now < ms(entry.expiresAt) ? { kind: "continue", until: ms(entry.expiresAt) } : { kind: "submitted" };
  if (now < ms(a.startsAt)) return { kind: "enrolled", until: ms(a.startsAt) };
  return now < ms(a.startWindowEndsAt) ? { kind: "start", until: ms(a.startWindowEndsAt) } : { kind: "missed" };
}

export const PHASES = { DRAFT: ["draft", "Draft"], UPCOMING: ["", "Upcoming"], ONGOING: ["free", "Live now"], ENDED: ["med", "Ended"] };
export const TYPES = { SINGLE_CHOICE: "Single choice", MULTIPLE_CHOICE: "Multiple choice", CODING: "Coding" };

// ---- Full screen ----

/** Phones without a full-screen API (iPhone) can still take a test; switching away is counted there too. */
export const canFullScreen = () => !!document.documentElement.requestFullscreen && document.fullscreenEnabled !== false;
export const isFullScreen = () => !!document.fullscreenElement;
/** Has to be called from a click. */
export async function enterFullScreen() {
  if (!canFullScreen() || isFullScreen()) return;
  try {
    await document.documentElement.requestFullscreen({ navigationUI: "hide" });
    // Esc then has to be held down, so it isn't pressed by accident (Chrome and Edge).
    await navigator.keyboard?.lock?.(["Escape"]);
  } catch {
    /* refused: the test page asks again */
  }
}
export function leaveFullScreen() {
  navigator.keyboard?.unlock?.();
  if (isFullScreen()) document.exitFullscreen().catch(() => {});
}
