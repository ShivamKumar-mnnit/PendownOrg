import { useState } from "react";
import { ErrorNote } from "../../components/DataState";
import { apost, aput, fmtMinutes, fmtTime } from "../../lib/assessments";
import { fmtWhen } from "../../lib/data";

// Name, description and times of an assessment. Creates a draft, or changes `initial`. `wide`:
// texts and times next to each other, for a page of its own.

const two = (n) => String(n).padStart(2, "0");
/** For <input type="datetime-local">, in the time zone of the admin. */
const local = (date) => `${date.getFullYear()}-${two(date.getMonth() + 1)}-${two(date.getDate())}T${two(date.getHours())}:${two(date.getMinutes())}`;

function start(a) {
  return {
    title: a?.title || "",
    description: a?.description || "",
    instructions: a?.instructions || "",
    startsAt: a ? local(new Date(a.startsAt)) : "",
    enrollEndsAt: a ? local(new Date(a.enrollEndsAt)) : "",
    window: a?.startWindowMinutes ?? 30,
    duration: a?.durationMinutes ?? 60,
  };
}

/** Hours and minutes, kept as minutes. */
function HoursMinutes({ text, value, onChange, hint }) {
  const h = Math.floor(value / 60);
  const part = (n, max) => Math.min(max, Math.max(0, Math.floor(Number(n) || 0)));
  return (
    <fieldset className="hm">
      <legend>{text}</legend>
      <label>
        <input className="inp" type="number" min="0" max="720" value={h} onChange={(e) => onChange(part(e.target.value, 720) * 60 + (value % 60))} aria-label={`${text}: hours`} /> h
      </label>
      <label>
        <input className="inp" type="number" min="0" max="59" value={value % 60} onChange={(e) => onChange(h * 60 + part(e.target.value, 59))} aria-label={`${text}: minutes`} /> min
      </label>
      {hint && <small>{hint}</small>}
    </fieldset>
  );
}

export default function InfoForm({ initial, submitText, onSaved, onCancel, wide = false }) {
  const [f, setF] = useState(() => start(initial));
  // The end of enrollment follows the start until it is set by hand.
  const [linked, setLinked] = useState(!initial || initial.enrollEndsAt === initial.startsAt);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState(null);
  const [problem, setProblem] = useState("");
  const fe = err?.fieldErrors || {};
  const put = (next) => {
    setF({ ...f, ...next });
    setProblem("");
  };
  const set = (k) => (e) => put({ [k]: e.target.value });
  const begin = new Date(f.startsAt);
  const enroll = new Date(f.enrollEndsAt);
  const valid = !Number.isNaN(begin.getTime());
  const enrollValid = !Number.isNaN(enroll.getTime());
  const closes = new Date(begin.getTime() + f.window * 60_000);
  const ends = new Date(closes.getTime() + f.duration * 60_000);

  async function submit(e) {
    e.preventDefault();
    const now = Date.now();
    const checks = [
      [!f.title.trim(), "Write a name."],
      [!valid, "Choose the start date and time."],
      [!enrollValid, "Choose when enrollment ends."],
      [f.window < 1, "The start window needs at least one minute."],
      [f.duration < 1 || f.duration > 720, "The duration has to be between 1 minute and 12 hours."],
      [begin <= now || enroll <= now, "The start and the end of enrollment have to be in the future."],
      [enroll > closes, "Enrollment has to end before the start window is over."],
    ];
    const wrong = checks.find(([bad]) => bad)?.[1] || "";
    setProblem(wrong);
    if (wrong) return;
    setBusy(true);
    setErr(null);
    const body = {
      title: f.title.trim(),
      description: f.description.trim() || undefined,
      instructions: f.instructions.trim() || undefined,
      startsAt: begin.toISOString(),
      enrollEndsAt: enroll.toISOString(),
      startWindowMinutes: f.window,
      durationMinutes: f.duration,
    };
    try {
      onSaved(initial ? await aput(`/admin/assessments/${initial.id}`, body) : await apost("/admin/assessments", body));
    } catch (x) {
      setErr(x);
    }
    setBusy(false);
  }

  return (
    <form className={`info-form${wide ? " wide" : ""}`} onSubmit={submit} noValidate>
      <div className="info-cols">
        <div>
          <label className="lbl">
            Name
            <input className={`inp${fe.title ? " err" : ""}`} value={f.title} onChange={set("title")} maxLength={150} placeholder="Campus placement test 1" />
          </label>
          <label className="lbl">
            Description
            <textarea className="inp" rows={wide ? 6 : 3} value={f.description} onChange={set("description")} maxLength={10000} placeholder="What is this test about?" />
            <small>Students see the times, the number of questions and the total marks automatically, so you don't need to write them here.</small>
          </label>
          <label className="lbl">
            <span>
              Instructions <small>(optional)</small>
            </span>
            <textarea className="inp" rows={wide ? 5 : 2} value={f.instructions} onChange={set("instructions")} maxLength={10000} />
          </label>
        </div>
        <div>
          <label className="lbl">
            Start date and time
            <input
              className="inp"
              type="datetime-local"
              value={f.startsAt}
              onChange={(e) => put({ startsAt: e.target.value, ...(linked ? { enrollEndsAt: e.target.value } : {}) })}
            />
          </label>
          <HoursMinutes text="Start window" value={f.window} onChange={(window) => put({ window })} hint="How long students can press Start" />
          <HoursMinutes text="Duration" value={f.duration} onChange={(duration) => put({ duration })} hint="Time for each student, from their start" />
          <label className="lbl">
            Enrollment ends
            <input
              className="inp"
              type="datetime-local"
              value={f.enrollEndsAt}
              onChange={(e) => {
                setLinked(false);
                put({ enrollEndsAt: e.target.value });
              }}
            />
          </label>
          {valid && f.window > 0 && f.duration > 0 && (
            <ul className="info-sum">
              {enrollValid && (
                <li>
                  Enrollment closes: <b>{fmtWhen(enroll)}</b>
                </li>
              )}
              <li>
                Students can start: <b>{fmtWhen(begin)}</b> to <b>{closes.toDateString() === begin.toDateString() ? fmtTime(closes) : fmtWhen(closes)}</b>
              </li>
              <li>
                Time for each student: <b>{fmtMinutes(f.duration)}</b>
              </li>
              <li>
                Test ends and scoring opens: <b>{fmtWhen(ends)}</b>
              </li>
            </ul>
          )}
        </div>
      </div>
      {problem && (
        <p className="note bad" role="alert">
          {problem}
        </p>
      )}
      <ErrorNote error={err} />
      <div className="as-modal-act">
        {onCancel && (
          <button type="button" className="btn ghost" onClick={onCancel}>
            Cancel
          </button>
        )}
        <button type="submit" className="btn" disabled={busy}>
          {busy ? "Saving…" : submitText}
        </button>
      </div>
    </form>
  );
}
