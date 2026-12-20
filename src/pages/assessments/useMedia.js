import { useCallback, useEffect, useRef, useState } from "react";

// Camera and microphone for a test. Nothing is recorded or sent: the test only checks that both
// stay on.

const REASONS = {
  NotAllowedError: "Camera or microphone access is blocked. Allow both in the address bar of your browser, then check again.",
  NotFoundError: "No camera or microphone was found. Connect one, then check again.",
  NotReadableError: "Another app is using your camera or microphone. Close it, then check again.",
};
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

  const stop = useCallback(() => {
    current.current?.getTracks().forEach((t) => t.stop());
    current.current = null;
    setStream(null);
    setOn({ camera: false, mic: false });
  }, []);

  const ask = useCallback(async () => {
    setError("");
    if (!navigator.mediaDevices?.getUserMedia) return setError("This browser can't use the camera. Open the test in Chrome or Edge.");
    setAsking(true);
    try {
      const next = await navigator.mediaDevices.getUserMedia({ video: { width: { ideal: 640 } }, audio: true });
      if (gone.current) return next.getTracks().forEach((t) => t.stop());
      current.current?.getTracks().forEach((t) => t.stop());
      current.current = next;
      setStream(next);
      setOn({ camera: working(next, "video"), mic: working(next, "audio") });
    } catch (e) {
      setError(REASONS[e.name] || "The camera and microphone could not be started. Check again.");
    } finally {
      setAsking(false);
    }
  }, []);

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
