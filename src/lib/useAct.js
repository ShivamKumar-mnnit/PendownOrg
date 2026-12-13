import { useState } from "react";

/** Runs an action with busy / error state. `after` gets the answer. */
export function useAct() {
  const [busy, setBusy] = useState("");
  const [err, setErr] = useState(null);
  const run = async (key, fn, after) => {
    setBusy(key);
    setErr(null);
    try {
      const result = await fn();
      after?.(result);
    } catch (e) {
      setErr(e);
    }
    setBusy("");
  };
  return { busy, err, run };
}
