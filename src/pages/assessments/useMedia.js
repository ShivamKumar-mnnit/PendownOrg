import { useCallback, useEffect, useRef, useState } from "react";

// Camera and microphone for a test. Nothing is recorded or sent: the test only checks that both
// stay on.

const VIDEO = { width: { ideal: 640 } };
const get = (constraints) => navigator.mediaDevices.getUserMedia(constraints);

/** What to do about a device that didn't start. `name` is "camera", "microphone" or both. */
function reason(e, name) {
  if (e.name === "NotAllowedError") return `Your ${name} is blocked. Click the icon to the left of the web address, allow the ${name}, then check again.`;
  if (e.name === "NotFoundError") return `No ${name} was found. It may be unplugged or turned off in the settings of your computer. Turn it on, then check again.`;
  if (e.name === "NotReadableError") return `Your ${name} is used by another app. Close that app, then check again.`;
  return `Your ${name} could not be started. Check again.`;
}

/**
 * Asks for both at once, so there is one question. The browser refuses without asking when one of
 * the two is missing; then each is asked for alone, to start the one that works and name the other.
 */
async function open() {
  try {
    return { stream: await get({ video: VIDEO, audio: true }), error: "" };
  } catch (e) {
    if (e.name === "NotAllowedError") return { stream: null, error: reason(e, "camera or microphone") };
  }
  const tracks = [];
  const errors = [];
  for (const [name, constraints] of [["camera", { video: VIDEO }], ["microphone", { audio: true }]]) {
    try {
      tracks.push(...(await get(constraints)).getTracks());
    } catch (e) {
      errors.push(reason(e, name));
    }
  }
  return { stream: tracks.length ? new MediaStream(tracks) : null, error: errors.join(" ") };
}
const working = (stream, kind) => {
  const t = stream?.getTracks().find((x) => x.kind === kind);
  return !!t && t.readyState === "live" && !t.muted;
};

export function useMedia() {
  const [stream, setStream] = useState(null);
  const [error, setError] = useState("");
  const [asking, setAsking] = useState(false);
  const [on, setOn] = useState({ camera: false, mic: false });
  const current = useRef(null);
  const gone = useRef(false);
  const busy = useRef(false);

  const stop = useCallback(() => {
    current.current?.getTracks().forEach((t) => t.stop());
    current.current = null;
    setStream(null);
    setOn({ camera: false, mic: false });
  }, []);

  const ask = useCallback(async () => {
    if (busy.current) return;
    setError("");
    if (!navigator.mediaDevices?.getUserMedia) return setError("This browser can't use the camera. Open the test in Chrome or Edge.");
    busy.current = true;
    setAsking(true);
    current.current?.getTracks().forEach((t) => t.stop());
    const { stream: next, error: problem } = await open();
    busy.current = false;
    if (gone.current) return next?.getTracks().forEach((t) => t.stop());
    current.current = next;
    setStream(next);
    setOn({ camera: working(next, "video"), mic: working(next, "audio") });
    setError(problem);
    setAsking(false);
  }, []);

  // Something was plugged in or turned on after a problem: try again without a click.
  useEffect(() => {
    if (!error || !navigator.mediaDevices?.addEventListener) return;
    navigator.mediaDevices.addEventListener("devicechange", ask);
    return () => navigator.mediaDevices.removeEventListener("devicechange", ask);
  }, [error, ask]);

  // Unplugged, switched off or taken by another app. Two checks in a row, because browsers mute
  // a track for a moment now and then.
  useEffect(() => {
    if (!stream) return;
    let bad = 0;
    const t = setInterval(() => {
      const next = { camera: working(stream, "video"), mic: working(stream, "audio") };
      bad = next.camera && next.mic ? 0 : bad + 1;
      if (bad !== 1) setOn((o) => (o.camera === next.camera && o.mic === next.mic ? o : next));
    }, 1500);
    return () => clearInterval(t);
  }, [stream]);

  useEffect(() => {
    gone.current = false;
    return () => {
      gone.current = true;
      current.current?.getTracks().forEach((t) => t.stop());
      current.current = null;
    };
  }, []);

  return { stream, on, ready: on.camera && on.mic, error, asking, ask, stop };
}

/** How loud the microphone is now, 0 to 1, about 10 times a second. */
export function useMicLevel(stream) {
  const [level, setLevel] = useState(0);
  useEffect(() => {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!stream || !Ctx || !stream.getAudioTracks().length) return;
    const ctx = new Ctx();
    const analyser = ctx.createAnalyser();
    analyser.fftSize = 512;
    ctx.createMediaStreamSource(stream).connect(analyser);
    const buf = new Uint8Array(analyser.fftSize);
    const t = setInterval(() => {
      analyser.getByteTimeDomainData(buf);
      let sum = 0;
      for (const v of buf) sum += ((v - 128) / 128) ** 2;
      setLevel(Math.min(1, Math.sqrt(sum / buf.length) * 5));
    }, 100);
    return () => {
      clearInterval(t);
      ctx.close().catch(() => {});
    };
  }, [stream]);
  return level;
}
