import { useEffect, useRef, useState } from "react";
import { Camera, ClipboardCheck, Clock, Hourglass, ListChecks, Mic, Trophy } from "lucide-react";
import { ErrorNote } from "../../components/DataState";
import { enterFullScreen, fmtCountdown, fmtMinutes, fmtTime, ms, num } from "../../lib/assessments";
import { useMicLevel } from "./useMedia";

// The page before the test: details on the left; name, consent, camera and microphone on the
// right. Start opens after one minute, so everybody reads this page.

const WAIT = 60;
const FORM_KEY = "anobyt_assessment_form";

function remembered(user) {
  let saved = {};
  try {
    saved = JSON.parse(localStorage.getItem(FORM_KEY)) || {};
  } catch {
    /* nothing saved */
  }
  if (saved.userId !== user.id) saved = {};
  return { name: saved.name || user.name || "", email: saved.email || user.email || "", phone: saved.phone || "", college: saved.college || "" };
}

export function Preview({ stream, className }) {
  const ref = useRef(null);
  useEffect(() => {
    if (ref.current) ref.current.srcObject = stream;
  }, [stream]);
  return <video ref={ref} className={className} autoPlay playsInline muted aria-label="Your camera" />;
}

function SidePanel({ a }) {
  return (
    <aside className="tk-side">
      <div className="tk-side-grid" aria-hidden="true" />
      <div className="tk-logos" role="img" aria-label="Assessment by Anobyt">
        <span className="tk-ring r1" />
        <span className="tk-ring r2" />
        <span className="tk-tile">
          <ClipboardCheck />
          <b>Assessment</b>
        </span>
        <span className="tk-x">×</span>
        <span className="tk-tile white">
          <img src="/anobyt-icon.svg" alt="" />
          <b>Anobyt</b>
        </span>
      </div>
      <div className="tk-about">
        <h1>{a.title}</h1>
        {a.description && <p className="as-text">{a.description}</p>}
        <ul className="tk-facts">
          <li>
            <Clock /> <span>Duration</span> <b>{fmtMinutes(a.durationMinutes)}</b>
          </li>
          <li>
            <ListChecks /> <span>Questions</span> <b>{a.questionCount}</b>
          </li>
          <li>
            <Trophy /> <span>Total marks</span> <b>{num(a.totalMarks)}</b>
          </li>
          <li>
            <Hourglass /> <span>Start before</span> <b>{fmtTime(a.startWindowEndsAt)}</b>
          </li>
        </ul>
        {a.instructions && (
          <>
            <h2>Instructions</h2>
            <p className="as-text">{a.instructions}</p>
          </>
        )}
      </div>
    </aside>
  );
}

/** The camera picture and the sound meter. Both have to work before the test opens. */
export function DeviceCheck({ media }) {
  const level = useMicLevel(media.stream);
  const [heard, setHeard] = useState(false);
  // The browser asks for permission as soon as this is on the screen.
  const { ask, ready } = media;
  const first = useRef(true);
  useEffect(() => {
    if (first.current && !ready) ask();
    first.current = false;
  }, [ask, ready]);
  useEffect(() => {
    if (level > 0.12) setHeard(true);
  }, [level]);
  return (
    <div className="tk-dev">
      <div className="tk-cam">{media.stream ? <Preview stream={media.stream} /> : <Camera className="h-7 w-7" />}</div>
      <div className="tk-dev-main">
        <p className={media.on.camera ? "ok" : ""}>
          <Camera className="h-4 w-4" /> Camera <b>{media.on.camera ? "Working" : "Off"}</b>
        </p>
        <p className={media.on.mic ? "ok" : ""}>
          <Mic className="h-4 w-4" /> Microphone <b>{media.on.mic ? "Working" : "Off"}</b>
        </p>
        {media.ready ? (
          <>
            <div className="tk-meter" aria-hidden="true">
              <i style={{ width: `${Math.round(level * 100)}%` }} />
            </div>
            <small>{heard ? "We can hear you." : "Say something to check your microphone."}</small>
          </>
        ) : (
          <button type="button" className="btn sm" disabled={media.asking} onClick={media.ask}>
            {media.asking ? "Waiting for your permission…" : media.error ? "Check again" : "Allow and check"}
          </button>
        )}
        {media.error && (
          <small className="bad" role="alert">
            {media.error}
          </small>
        )}
      </div>
    </div>
  );
}

export default function PreCheck({ entry, user, media, now, error, initial, onStart }) {
  const a = entry.assessment;
  const [f, setF] = useState(() => initial || remembered(user));
  const [share, setShare] = useState(!!initial);
  const [rules, setRules] = useState(!!initial);
  // Once somebody has waited, a mistake in the form doesn't make them wait again.
  const [skipped, setSkipped] = useState(!!initial);
  const closes = entry.simulation ? Infinity : ms(a.startWindowEndsAt);
  // Somebody who opens this page in the last minute of the start window waits less.
  const [opensAt] = useState(() => now + Math.min(WAIT * 1000, Math.max(0, closes - now - 20_000)));
  const left = skipped ? 0 : opensAt - now;
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const fe = error?.fieldErrors || {};
  const ready = media.ready && share && rules && left <= 0;

  function submit(e) {
    e.preventDefault();
    if (!ready) return;
    enterFullScreen();
    try {
      localStorage.setItem(FORM_KEY, JSON.stringify({ ...f, userId: user.id }));
    } catch {
      /* not remembered */
    }
    onStart({ name: f.name.trim(), email: f.email.trim(), phone: f.phone.trim(), college: f.college.trim(), consentToShare: share, consentToRules: rules });
  }

  const field = (k, text, props) => (
    <label className="lbl">
      {text}
      <input className={`inp${fe[k] ? " err" : ""}`} value={f[k]} onChange={set(k)} required {...props} />
      {fe[k] && <small className="bad">{fe[k]}</small>}
    </label>
  );
  const missing = !media.ready ? "Turn on your camera and microphone to start." : !(share && rules) ? "Accept both statements to start." : "";

  return (
    <div className="tk-pre">
      <SidePanel a={a} />
      <form className="tk-form" onSubmit={submit}>
        <h2>Your details</h2>
        <p className="note">Your results are saved under these details.</p>
        <div className="two">
          {field("name", "Full name", { maxLength: 100, autoComplete: "name" })}
          {field("phone", "Contact number", { type: "tel", maxLength: 19, autoComplete: "tel", pattern: "\\+?[0-9][0-9 \\(\\)\\-]{6,18}", title: "A phone number, for example +91 98765 43210" })}
        </div>
        {field("email", "Email (college email preferred)", { type: "email", maxLength: 254, autoComplete: "email" })}
        {field("college", "College name", { maxLength: 200, autoComplete: "organization" })}

        <h3>Camera and microphone</h3>
        <DeviceCheck media={media} />
        <p className="tk-hint">Both stay on until you submit. Nothing is recorded.</p>

        <label className="tk-check">
          <input type="checkbox" checked={share} onChange={(e) => setShare(e.target.checked)} />
          <span>I agree that my details and answers are sent to the owner of this assessment for grading.</span>
        </label>
        <label className="tk-check">
          <input type="checkbox" checked={rules} onChange={(e) => setRules(e.target.checked)} />
          <span>I will not use unfair means. If I do, I am responsible and can be removed from this assessment.</span>
        </label>
        <ErrorNote error={error} />
        <div className="tk-start">
          <button type="submit" className="btn as-go" disabled={!ready}>
            {left > 0 ? `Start in ${fmtCountdown(left)}` : "Start the test"}
          </button>
          <span className="note" role="status">
            {missing || (left > 0 ? "Read the details while you wait." : "")}
          </span>
          {entry.simulation && left > 0 && (
            <button type="button" className="linkish" onClick={() => setSkipped(true)}>
              Skip the wait (simulation only)
            </button>
          )}
        </div>
      </form>
    </div>
  );
}
