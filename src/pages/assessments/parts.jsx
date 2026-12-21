import { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Check, ChevronRight, Copy, Play, Star, Trophy, X } from "lucide-react";
import { PHASES, enterFullScreen, entryApi, fmtCountdown, nextStep } from "../../lib/assessments";
import { useAccount } from "../../lib/account";
import "./assessments.css";

// Small pieces shared by the assessment pages.

export function Crumbs({ items }) {
  return (
    <nav className="as-crumbs" aria-label="Breadcrumb">
      {items.map(([text, to], i) => (
        <span key={text}>
          {i > 0 && <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />}
          {to ? <Link to={to}>{text}</Link> : <b aria-current="page">{text}</b>}
        </span>
      ))}
    </nav>
  );
}

export function PhaseTag({ phase }) {
  const [tone, text] = PHASES[phase] || ["draft", phase];
  return (
    <span className={`tag ${tone}`}>
      {phase === "ONGOING" && <i className="as-live" aria-hidden="true" />}
      {text}
    </span>
  );
}

/** A rated contest: its scores add to the students' contest rating. */
export function RatedTag() {
  return (
    <span className="tag rated" title="Scores of this assessment add to the contest rating">
      <Trophy className="h-3.5 w-3.5" /> Rated
    </span>
  );
}

/** Stars to show a rating, or to choose one when `onChange` is given. */
export function Stars({ value = 0, onChange, size = 18 }) {
  if (!onChange)
    return (
      <span className="as-stars" role="img" aria-label={`${value} of 5 stars`}>
        {[1, 2, 3, 4, 5].map((n) => (
          <Star key={n} size={size} className={n <= Math.round(value) ? "on" : ""} />
        ))}
      </span>
    );
  return (
    <span className="as-stars pick" role="radiogroup" aria-label="Rating">
      {[1, 2, 3, 4, 5].map((n) => (
        <button key={n} type="button" role="radio" aria-checked={value === n} aria-label={`${n} star${n > 1 ? "s" : ""}`} onClick={() => onChange(n)}>
          <Star size={size} className={n <= value ? "on" : ""} />
        </button>
      ))}
    </span>
  );
}

export function Modal({ title, onClose, wide, children }) {
  const box = useRef(null);
  useEffect(() => {
    box.current?.focus();
    const esc = (e) => e.key === "Escape" && onClose?.();
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, [onClose]);
  return (
    <div className="modal-back" onMouseDown={(e) => e.target === e.currentTarget && onClose?.()}>
      <div ref={box} tabIndex={-1} className="panel modal" role="dialog" aria-modal="true" aria-label={title} style={{ outline: 0, ...(wide ? { maxWidth: wide } : {}) }}>
        <h3>{title}</h3>
        {onClose && (
          <button type="button" className="ib modal-x" aria-label="Close" onClick={onClose}>
            <X className="h-4 w-4" />
          </button>
        )}
        {children}
      </div>
    </div>
  );
}

export function CopyLink({ url }) {
  const [done, setDone] = useState(false);
  async function copy() {
    try {
      await navigator.clipboard.writeText(url);
      setDone(true);
      setTimeout(() => setDone(false), 2000);
    } catch {
      /* the field can still be selected by hand */
    }
  }
  return (
    <div className="as-copy">
      <input className="inp" readOnly value={url} aria-label="Link to the assessment" onFocus={(e) => e.target.select()} />
      <button type="button" className="btn" onClick={copy}>
        {done ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />} {done ? "Copied" : "Copy"}
      </button>
    </div>
  );
}

/** The button of a student: Enroll, Enrolled with a countdown, Start, Continue or a short status. */
export function EntryAction({ a, entry, now, onChange, onError, big }) {
  const { user } = useAccount();
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);
  const step = nextStep(a, entry, now);
  const size = big ? "btn" : "btn sm";
  const left = step.until ? fmtCountdown(step.until - now) : "";

  async function enroll() {
    if (!user) return navigate(`/login?next=${encodeURIComponent(`/assessments/${a.id}`)}`);
    setBusy(true);
    onError?.(null);
    try {
      onChange?.(await entryApi(a.id).enroll());
    } catch (e) {
      onError?.(e);
    }
    setBusy(false);
  }
  function open() {
    enterFullScreen(); // only allowed directly in the click
    navigate(`/assessments/${a.id}/take`);
  }

  const note = (text, time) => (
    <span className="as-left">
      <small>{text}</small>
      {time && <b>{time}</b>}
    </span>
  );
  if (step.kind === "enroll")
    return (
      <div className="as-act">
        {note("Enroll within", left)}
        <button type="button" className={size} disabled={busy} onClick={enroll}>
          {busy ? "Enrolling…" : "Enroll"}
        </button>
      </div>
    );
  if (step.kind === "enrolled")
    return (
      <div className="as-act">
        {note("Starts in", left)}
        <span className={`${size} as-done`}>
          <Check className="h-4 w-4" /> Enrolled
        </span>
      </div>
    );
  if (step.kind === "start" || step.kind === "continue")
    return (
      <div className="as-act">
        {note(step.kind === "start" ? "Start within" : "Time left", left)}
        <button type="button" className={`${size} as-go`} onClick={open}>
          <Play className="h-4 w-4" /> {step.kind === "start" ? "Start" : "Continue"}
        </button>
      </div>
    );
  return (
    <div className="as-act">
      <span className="tag draft">{{ closed: "Enrollment closed", missed: "Not attempted", submitted: "Submitted" }[step.kind]}</span>
    </div>
  );
}
