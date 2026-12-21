import { lazy, Suspense, useCallback, useEffect, useRef, useState } from "react";
import { ArrowRight, CameraOff, Clock, MonitorX, Save } from "lucide-react";
import { ErrorNote, Loading } from "../../components/DataState";
import { TYPES, canFullScreen, enterFullScreen, fmtCountdown, isFullScreen, ms, num, plural } from "../../lib/assessments";
import { Preview } from "./PreCheck";
import { Modal } from "./parts";

// The running test. Answers are saved as the student works, so a crash or a lost connection
// costs nothing. The server decides about time and exits; this page only reports.

const CodeQuestion = lazy(() => import("../../components/CodeQuestion"));
const SAVE_DELAY = 1200;

const hasAnswer = (a) => !!(a?.options?.length || a?.code?.trim());

export default function Runner({ test, api, now, media, onOver, onLost }) {
  const { questions, sessionKey } = test;
  const [entry, setEntry] = useState(test.entry);
  const [answers, setAnswers] = useState(test.answers || {});
  const [i, setI] = useState(0);
  const [seen, setSeen] = useState(() => new Set([0]));
  const [saving, setSaving] = useState("");
  const [away, setAway] = useState(() => canFullScreen() && !isFullScreen());
  const [finishing, setFinishing] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [err, setErr] = useState(null);
  const [question, setQuestion] = useState(null); // an open yes/no question
  const [cleared, setCleared] = useState(0);
  const [drafts] = useState(() => new Map()); // code per question and language, see CodeQuestion
  const [checks] = useState(() => new Map()); // the last test case results per question
  const editor = useRef(null); // { id, language, code } of the coding question on the screen
  const q = questions[i];
  const last = i === questions.length - 1;
  const left = ms(entry.expiresAt) - now;

  // Read by timers and events, so they never work with old values.
  const latest = useRef(answers);
  const dirty = useRef(new Set());
  const seconds = useRef({ ...test.secondsSpent });
  const chain = useRef(Promise.resolve());
  const timer = useRef(null);
  const over = useRef(false);
  const awayNow = useRef(away);
  const shown = useRef(q.id);

  const end = useCallback(
    (e) => {
      if (over.current) return;
      over.current = true;
      clearTimeout(timer.current);
      onOver(e);
    },
    [onOver],
  );
  /** True when this page can't go on: closed on the server, or opened in another window. */
  const failed = useCallback(
    (x) => {
      if (!["TEST_CLOSED", "OPENED_ELSEWHERE", "NOT_ENROLLED"].includes(x.code)) return false;
      if (!over.current) {
        over.current = true;
        clearTimeout(timer.current);
        onLost(x);
      }
      return true;
    },
    [onLost],
  );

  /** Sends what changed. One request at a time, so an older answer never overwrites a newer one. */
  const save = useCallback(() => {
    clearTimeout(timer.current);
    chain.current = chain.current.then(async () => {
      if (over.current) return;
      const ids = [...dirty.current];
      dirty.current.clear();
      try {
        const e = await api.save({ sessionKey, answers: Object.fromEntries(ids.map((id) => [id, latest.current[id]])), secondsSpent: seconds.current });
        setEntry(e);
        if (ids.length && !dirty.current.size) setSaving("Saved");
        if (e.status === "SUBMITTED") end(e);
      } catch (x) {
        ids.forEach((id) => dirty.current.add(id));
        if (failed(x)) return;
        if (dirty.current.size) setSaving("Not saved yet. Trying again…");
        clearTimeout(timer.current);
        timer.current = setTimeout(save, 4000);
      }
    });
    return chain.current;
  }, [api, sessionKey, end, failed]);

  const submit = useCallback(
    async (auto) => {
      if (over.current) return;
      setSubmitting(true);
      setErr(null);
      clearTimeout(timer.current);
      await chain.current;
      while (!over.current) {
        try {
          return end(await api.submit({ sessionKey, answers: latest.current, secondsSpent: seconds.current }));
        } catch (x) {
          if (failed(x)) return;
          if (!auto) {
            setErr(x);
            return setSubmitting(false);
          }
          await new Promise((r) => setTimeout(r, 3000));
        }
      }
    },
    [api, sessionKey, end, failed],
  );

  // ---- time ----
  const timeUp = left <= 0;
  useEffect(() => {
    if (timeUp) submit(true);
  }, [timeUp, submit]);
  useEffect(() => {
    const count = setInterval(() => {
      if (!awayNow.current) seconds.current[shown.current] = (seconds.current[shown.current] || 0) + 1;
    }, 1000);
    const regular = setInterval(save, 45_000);
    return () => {
      clearInterval(count);
      clearInterval(regular);
      clearTimeout(timer.current);
    };
  }, [save]);

  // ---- leaving the test ----
  useEffect(() => {
    function leave() {
      if (awayNow.current || over.current) return;
      awayNow.current = true;
      setAway(true);
      const report = async (tries) => {
        if (over.current) return;
        try {
          const e = await api.exit(sessionKey);
          setEntry(e);
          if (e.status === "SUBMITTED") end(e);
        } catch (x) {
          if (!failed(x) && tries > 1) setTimeout(() => report(tries - 1), 3000);
        }
      };
      // The answers first: the report can close the test.
      save().then(() => report(5));
    }
    const onFull = () => canFullScreen() && !isFullScreen() && leave();
    const onHide = () => document.hidden && leave();
    // Another window in front. If it was only for a moment, the focus is back a second later.
    const onBlur = () => setTimeout(() => !document.hasFocus() && leave(), 1000);
    const onUnload = (e) => {
      if (!over.current) e.preventDefault();
    };
    document.addEventListener("fullscreenchange", onFull);
    document.addEventListener("visibilitychange", onHide);
    window.addEventListener("blur", onBlur);
    window.addEventListener("beforeunload", onUnload);
    return () => {
      document.removeEventListener("fullscreenchange", onFull);
      document.removeEventListener("visibilitychange", onHide);
      window.removeEventListener("blur", onBlur);
      window.removeEventListener("beforeunload", onUnload);
    };
  }, [api, sessionKey, save, end, failed]);

  async function comeBack() {
    await enterFullScreen();
    if (canFullScreen() && !isFullScreen()) return;
    awayNow.current = false;
    setAway(false);
  }

  // ---- answers ----
  function answer(id, value) {
    latest.current = { ...latest.current, [id]: value };
    dirty.current.add(id);
    setAnswers(latest.current);
    setSaving("Saving…");
    clearTimeout(timer.current);
    timer.current = setTimeout(save, SAVE_DELAY);
  }
  function pick(key) {
    const chosen = answers[q.id]?.options || [];
    answer(q.id, { options: q.type === "MULTIPLE_CHOICE" ? (chosen.includes(key) ? chosen.filter((k) => k !== key) : [...chosen, key]) : [key] });
  }
  const ask = useCallback((text) => new Promise((resolve) => setQuestion({ text, resolve })), []);
  const reply = (yes) => {
    question.resolve(yes);
    setQuestion(null);
  };
  async function clear() {
    if (q.type !== "CODING") return answer(q.id, { options: [] });
    if (!(await ask("Remove your code for this question?"))) return;
    for (const k of [...drafts.keys()]) if (k.startsWith(q.id + ":")) drafts.delete(k);
    checks.delete(q.id);
    answer(q.id, {});
    setCleared((n) => n + 1);
  }
  /** "Save" means what is on the screen, also code that was never edited. */
  function keepEditor() {
    const c = editor.current;
    if (q.type !== "CODING" || !c || c.id !== q.id || !c.code.trim()) return;
    const a = latest.current[q.id];
    if (a?.code !== c.code || a?.language !== c.language) answer(q.id, { language: c.language, code: c.code });
  }
  const tests = {
    results: checks,
    run: async (language, code) => {
      try {
        return await api.run({ sessionKey, questionId: q.id, language, code });
      } catch (x) {
        failed(x);
        throw x;
      }
    },
  };
  function go(n) {
    shown.current = questions[n].id;
    setI(n);
    setSeen((s) => new Set(s).add(n));
    document.querySelector(".run-body")?.scrollTo(0, 0);
  }

  const done = questions.filter((x) => hasAnswer(answers[x.id])).length;
  const open = questions.length - done;
  const blocked = away || !media.ready;
  const exitsLeft = entry.exitsAllowed - entry.exits;

  return (
    <div className="exam">
      <header className="run-top">
        <img src="/anobyt-icon.svg" alt="" width="26" height="26" />
        <b className="run-title">{entry.assessment.title}</b>
        <span className="run-saved" role="status">
          {saving}
        </span>
        <span className={`run-exits${entry.exits ? " some" : ""}`} title="How often you left the test">
          Exits {entry.exits} of {entry.exitsAllowed}
        </span>
        <span className={`run-clock${left < 300_000 ? " low" : ""}`} role="timer" aria-label="Time left">
          <Clock className="h-4 w-4" /> {fmtCountdown(left)}
        </span>
      </header>

      {/* Behind a notice nothing can be read, clicked or reached with the keyboard. */}
      <div className={`run-grid${blocked ? " blocked" : ""}`} inert={blocked || timeUp}>
        <nav className="run-nav" aria-label="Questions">
          <ol>
            {questions.map((x, n) => (
              <li key={x.id}>
                <button
                  type="button"
                  className={`${n === i ? "on" : ""}${hasAnswer(answers[x.id]) ? " done" : seen.has(n) ? " seen" : ""}`}
                  aria-current={n === i ? "step" : undefined}
                  aria-label={`Question ${n + 1}${hasAnswer(answers[x.id]) ? ", answered" : ""}`}
                  onClick={() => go(n)}
                >
                  {n + 1}
                </button>
              </li>
            ))}
          </ol>
          <p>
            {done}/{questions.length}
            <small>answered</small>
          </p>
          {media.stream && <Preview stream={media.stream} className="run-cam" />}
        </nav>

        <main className="run-body">
          <div className={`run-q${q.type === "CODING" ? " wide" : ""}`}>
            <div className="run-q-head">
              <h1>
                Question {i + 1} <small>of {questions.length}</small>
              </h1>
              <span className="tag">{TYPES[q.type]}</span>
              <span className="tag free">{plural(num(q.marks), "mark")}</span>
            </div>
            {q.type === "CODING" ? (
              <>
                <h2 className="as-h2">{q.title}</h2>
                <Suspense fallback={<Loading text="Loading the editor…" />}>
                  <CodeQuestion key={`${q.id}:${cleared}`} q={q} answer={answers[q.id]} onAnswer={(v) => answer(q.id, v)} drafts={drafts} ask={ask} tests={tests} current={editor} />
                </Suspense>
              </>
            ) : (
              <>
                <p className="att-text">{q.text}</p>
                {q.imageUrl && <img src={q.imageUrl} alt="" className="run-img" />}
                {q.type === "MULTIPLE_CHOICE" && <p className="note">More than one option can be right.</p>}
                <div className="att-opts">
                  {q.options.map((o) => {
                    const on = !!answers[q.id]?.options?.includes(o.key);
                    return (
                      <button key={o.key} type="button" className={`att-opt${on ? " on" : ""}`} aria-pressed={on} onClick={() => pick(o.key)}>
                        <i>{o.key}</i> {o.text}
                      </button>
                    );
                  })}
                </div>
              </>
            )}
          </div>
        </main>

        <footer className="run-foot">
          {hasAnswer(answers[q.id]) && (
            <button type="button" className="linkish" onClick={clear}>
              Clear answer
            </button>
          )}
          <span style={{ flex: 1 }} />
          {last ? (
            <button
              type="button"
              className="btn as-go"
              onClick={() => {
                keepEditor();
                save();
                setErr(null);
                setFinishing(true);
              }}
            >
              <Save className="h-4 w-4" /> Save and finish
            </button>
          ) : (
            <>
              <button type="button" className="btn ghost" onClick={() => go(i + 1)}>
                Next <ArrowRight className="h-4 w-4" />
              </button>
              <button
                type="button"
                className="btn"
                onClick={() => {
                  keepEditor();
                  save();
                  go(i + 1);
                }}
              >
                <Save className="h-4 w-4" /> Save and next
              </button>
            </>
          )}
        </footer>
      </div>

      {timeUp ? (
        <div className="run-cover">
          <div className="panel" role="alertdialog" aria-label="Time up">
            <Clock className="run-cover-ic" />
            <h2>Time up</h2>
            <p>Your test is being submitted. Don't close this page.</p>
          </div>
        </div>
      ) : away ? (
        <div className="run-cover">
          <div className="panel" role="alertdialog" aria-label="You left the test">
            <MonitorX className="run-cover-ic bad" />
            <h2>{entry.exits ? "You left the test" : "The test needs the full screen"}</h2>
            <p>
              {entry.exits === 0
                ? "Open the full screen to see the questions."
                : exitsLeft > 0
                  ? `You have left ${plural(entry.exits, "time")}. If you leave more than ${entry.exitsAllowed} times, your test is submitted.`
                  : "This was your last allowed exit. If you leave again, your test is submitted."}{" "}
              Your time keeps running.
            </p>
            <button type="button" className="btn" onClick={comeBack} autoFocus>
              Back to the test
            </button>
          </div>
        </div>
      ) : !media.ready ? (
        <div className="run-cover">
          <div className="panel" role="alertdialog" aria-label="Camera or microphone off">
            <CameraOff className="run-cover-ic bad" />
            <h2>Your {!media.on.camera && !media.on.mic ? "camera and microphone are" : !media.on.camera ? "camera is" : "microphone is"} off</h2>
            <p>Both have to stay on during the test. Your time keeps running.</p>
            {media.error && <p className="note bad">{media.error}</p>}
            <button type="button" className="btn" disabled={media.asking} onClick={media.ask} autoFocus>
              {media.asking ? "Turning on…" : "Turn on again"}
            </button>
          </div>
        </div>
      ) : finishing ? (
        <Modal title="Finish the test?" onClose={submitting ? undefined : () => setFinishing(false)}>
          <p style={{ margin: 0 }}>
            You answered {done} of {questions.length} questions.
            {open > 0 && ` ${plural(open, "question")} still ${open === 1 ? "has" : "have"} no answer.`}
          </p>
          <p className="note">You can't change your answers after this.</p>
          <ErrorNote error={err} />
          <div className="as-modal-act">
            <button type="button" className="btn ghost" disabled={submitting} onClick={() => setFinishing(false)}>
              Go back
            </button>
            <button type="button" className="btn as-go" disabled={submitting} onClick={() => submit(false)}>
              {submitting ? "Submitting…" : "Submit test"}
            </button>
          </div>
        </Modal>
      ) : (
        question && (
          <Modal title={question.text} onClose={() => reply(false)}>
            <div className="as-modal-act">
              <button type="button" className="btn ghost" onClick={() => reply(false)}>
                Cancel
              </button>
              <button type="button" className="btn" onClick={() => reply(true)}>
                Yes
              </button>
            </div>
          </Modal>
        )
      )}
    </div>
  );
}
