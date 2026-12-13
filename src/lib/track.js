// The learner type picked under "Prepare" (school, college, gov). Remembered on this device so
// the header can show that track's most important links. Visiting a track's page picks it too.

import { useSyncExternalStore } from "react";
import { TRACKS } from "../components/navMenu";

const KEY = "anobyt_track";
const subs = new Set();
let current = (() => {
  try {
    return localStorage.getItem(KEY) || "";
  } catch {
    return "";
  }
})();

export function setTrack(id) {
  if (id === current) return;
  current = id || "";
  try {
    if (current) localStorage.setItem(KEY, current);
    else localStorage.removeItem(KEY);
  } catch {
    /* storage blocked: remembered for this page only */
  }
  subs.forEach((f) => f());
}

const subscribe = (f) => (subs.add(f), () => subs.delete(f));
/** The picked track object from TRACKS, or null. */
export function useTrack() {
  const id = useSyncExternalStore(subscribe, () => current, () => "");
  return TRACKS.find((t) => t.id === id && !t.soon) || null;
}

/** The track whose page this path is, or null. */
export const trackForPath = (pathname) => TRACKS.find((t) => t.to && !t.soon && pathname === t.to) || null;
