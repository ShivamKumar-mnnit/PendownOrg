import { lazy, Suspense, useCallback, useEffect, useRef, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { CheckCircle2, Clock, MinusCircle, XCircle } from "lucide-react";
import { Page } from "../components/ui";
import { ErrorNote, Loading } from "../components/DataState";
import RequireAuth from "../components/RequireAuth";
import { get, label, post, put, useData } from "../lib/data";
import { usePageSEO } from "../lib/seo";

// One mock test: details, then the attempt (countdown until expiresAt, answers saved as you
// go, submitted by itself when the time is over), then the result with solutions.
// Starting again resumes the running attempt and does not use another test of the plan.
// A test can mix MCQs, numbers and coding questions. Only coding questions get an editor; their
// code is judged after submitting, and the result page follows until that is done.

const CodeQuestion = lazy(() => import("../components/CodeQuestion"));
const LANG_NAMES = { c: "C", cpp: "C++", java: "Java", python: "Python", javascript: "JavaScript" };

export default function TestAttempt({ resultOnly = false }) {
  return <RequireAuth>{resultOnly ? <ResultPage /> : <TestPage />}</RequireAuth>;
}

function TestPage() {
  const { id } = useParams();
  const test = useData(`/tests/${encodeURIComponent(id)}`);
  const [attempt, setAttempt] = useState(null);
  const [result, setResult] = useState(null);
  const [err, setErr] = useState(null);
  const [busy, setBusy] = useState(false);
  usePageSEO({ title: test.data?.title || "Mock test", description: "Take this mock test on Anobyt.", path: `/tests/${id}`, noindex: true });

  async function start() {
    setBusy(true);
    setErr(null);
    try {
      setAttempt(await post(`/tests/${id}/attempts`));
    } catch (e) {
      setErr(e);
    }
    setBusy(false);
  }

  if (result) return <Result r={result} />;
  if (attempt) return <Attempt attempt={attempt} onDone={setResult} />;
  if (test.loading && !test.data) return <Page narrow={620}><Loading /></Page>;
  if (test.error) return <Page narrow={620}><ErrorNote error={test.error} onRetry={test.reload} /></Page>;
  const t = test.data;
  return (
    <Page narrow={720}>
      <Link className="linkish" to="/tests">
        ← All tests
      </Link>
      <div className="panel" style={{ marginTop: 12 }}>
        <div className="row" style={{ gap: 6 }}>
          <span className="tag">{label(t.type)}</span>
          {t.subject && <span className="tag">{t.subject}</span>}
          {t.premium && <span className="tag prem">Needs a plan</span>}
        </div>
        <h1 style={{ fontSize: 30, margin: "12px 0 6px" }}>{t.title}</h1>
        {t.description && <p className="note">{t.description}</p>}
        <dl className="kv">
          <dt>Time</dt>
          <dd>{t.durationMinutes} minutes</dd>
          <dt>Questions</dt>
          <dd>
            {t.questionCount}
            {t.codingQuestionCount > 0 && `, ${t.codingQuestionCount} of them coding`}
          </dd>
          {t.myAttempts > 0 && (
            <>
              <dt>Your attempts</dt>
              <dd>{t.myAttempts}</dd>
            </>
          )}
        </dl>
        {t.instructions && (
          <>
            <h4>Instructions</h4>
            <p style={{ whiteSpace: "pre-wrap", color: "var(--color-fg-muted)" }}>{t.instructions}</p>
          </>
        )}
        <ul className="ck">
          <li>Your answers are saved as you go. If you close the tab, starting again continues the same attempt.</li>
          <li>The test is submitted by itself when the time is over.</li>
        </ul>
        <ErrorNote error={err} />
        <button type="button" className="btn" disabled={busy} onClick={start} style={{ marginTop: 14 }}>
          {busy ? "Starting…" : t.myAttempts > 0 ? "Start or continue" : "Start the test"}
        </button>
      </div>
    </Page>
  );
}

const fmtLeft = (ms) => {
  const s = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  return `${h ? h + ":" : ""}${String(m).padStart(h ? 2 : 1, "0")}:${String(sec).padStart(2, "0")}`;
};

function Attempt({ attempt, onDone }) {
  const [answers, setAnswers] = useState(() => attempt.answers || {});
  const [now, setNow] = useState(Date.now());
  const [saving, setSaving] = useState("");
  const [err, setErr] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [i, setI] = useState(0);
  const saveTimer = useRef(null);
  const latest = useRef(answers);
  const submitted = useRef(false);
  const [drafts] = useState(() => new Map()); // code per question and language, see CodeQuestion
  const [cleared, setCleared] = useState(0);
  const end = new Date(attempt.expiresAt).getTime();
  const left = end - now;
  const qs = attempt.questions || [];
  const q = qs[i];
  const hasCode = qs.some((x) => x.type === "CODING");

  const submit = useCallback(
    async (auto = false) => {
      if (submitted.current) return;
      if (!auto && !confirm("Submit the test? You can't change answers after this.")) return;
      submitted.current = true;
      clearTimeout(saveTimer.current);
      setSubmitting(true);
      setErr(null);
      try {
        onDone(await post(`/tests/attempts/${attempt.id}/submit`, { answers: latest.current }));
      } catch (e) {
        submitted.current = false;
        setErr(e);
        setSubmitting(false);
      }
    },
    [attempt.id, onDone],
  );

  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);
  useEffect(() => {
    if (left <= 0) submit(true);
  }, [left, submit]);
  useEffect(() => () => clearTimeout(saveTimer.current), []);

  function answer(qid, value) {
    const next = { ...latest.current, [qid]: value };
    latest.current = next;
    setAnswers(next);
    setSaving("Saving…");
    clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(async () => {
      try {
        await put(`/tests/attempts/${attempt.id}/answers`, { answers: latest.current });
        setSaving("Saved");
      } catch {
        setSaving("Not saved yet, retrying when you answer again");
      }
    }, 1200);
  }
  const answered = (qq) => {
    const a = answers[qq.id];
    return a && (!!a.code?.trim() || (a.options && a.options.length) || (a.number !== undefined && a.number !== null && a.number !== ""));
  };
  function clear(qq) {
    if (qq.type === "CODING") {
      if (!confirm("Remove your code for this question?")) return;
      for (const k of [...drafts.keys()]) if (k.startsWith(qq.id + ":")) drafts.delete(k);
      setCleared((n) => n + 1);
    }
    answer(qq.id, qq.type === "SINGLE_CHOICE" || qq.type === "MULTIPLE_CHOICE" ? { options: [] } : {});
  }
  function pick(qq, key) {
    const cur = answers[qq.id]?.options || [];
    const options = qq.type === "MULTIPLE_CHOICE" ? (cur.includes(key) ? cur.filter((k) => k !== key) : [...cur, key]) : [key];
    answer(qq.id, { options });
  }

  return (
    <Page narrow={hasCode ? 1440 : 1100}>
      <div className="att-top">
        <b>{attempt.title}</b>
        <span className="note" style={{ margin: 0 }}>{saving}</span>
        <span className={`att-clock${left < 60_000 ? " low" : ""}`}>
          <Clock className="h-4 w-4" /> {fmtLeft(left)}
        </span>
        <button type="button" className="btn sm" disabled={submitting} onClick={() => submit(false)}>
          {submitting ? "Submitting…" : "Submit"}
        </button>
      </div>
      <ErrorNote error={err} />
      <div className="att">
        <nav className="att-nav" aria-label="Questions">
          {qs.map((qq, n) => (
            <button key={qq.id} type="button" className={`${n === i ? "on" : ""}${answered(qq) ? " done" : ""}`} onClick={() => setI(n)} aria-label={`Question ${n + 1}${answered(qq) ? ", answered" : ""}`}>
              {n + 1}
            </button>
          ))}
        </nav>
        {q && (
          <section className="panel att-q">
            <div className="row" style={{ justifyContent: "space-between" }}>
              <span className="note" style={{ margin: 0 }}>
                Question {i + 1} of {qs.length} · {q.marks} mark{q.marks === 1 ? "" : "s"}
                {q.negativeMarks ? `, −${q.negativeMarks} if wrong` : ""}
                {q.type === "MULTIPLE_CHOICE" && " · more than one can be right"}
              </span>
              {q.topic && <span className="tag">{q.topic}</span>}
            </div>
            <p className="att-text">{q.text}</p>
            {q.imageUrl && <img src={q.imageUrl} alt="" style={{ maxWidth: "100%", borderRadius: 10, marginBottom: 12 }} />}
            {q.type === "CODING" ? (
              q.coding ? (
                <Suspense fallback={<Loading text="Loading the editor…" />}>
                  <CodeQuestion key={`${q.id}:${cleared}`} q={q} answer={answers[q.id]} onAnswer={(v) => answer(q.id, v)} drafts={drafts} />
                </Suspense>
              ) : (
                <p className="note bad">This problem could not be loaded. Continue with the other questions.</p>
              )
            ) : q.type === "NUMERIC" ? (
              <input
                className="inp"
                type="number"
                step="any"
                inputMode="decimal"
                style={{ maxWidth: 240 }}
                value={answers[q.id]?.number ?? ""}
                onChange={(e) => answer(q.id, { number: e.target.value === "" ? undefined : Number(e.target.value) })}
                aria-label="Your answer"
              />
            ) : (
              <div className="att-opts">
                {(q.options || []).map((o) => {
                  const on = (answers[q.id]?.options || []).includes(o.key);
                  return (
                    <button key={o.key} type="button" className={`att-opt${on ? " on" : ""}`} aria-pressed={on} onClick={() => pick(q, o.key)}>
                      <i>{o.key}</i> {o.text}
                    </button>
                  );
                })}
              </div>
            )}
            <div className="row" style={{ justifyContent: "space-between", marginTop: 18 }}>
              <button type="button" className="btn ghost sm" disabled={i === 0} onClick={() => setI(i - 1)}>
                Previous
              </button>
              {answered(q) && (
                <button type="button" className="linkish" onClick={() => clear(q)}>
                  Clear answer
                </button>
              )}
              <button type="button" className="btn ghost sm" disabled={i + 1 >= qs.length} onClick={() => setI(i + 1)}>
                Next
              </button>
            </div>
          </section>
        )}
      </div>
    </Page>
  );
}

function ResultPage() {
  const { attemptId } = useParams();
  const r = useData(`/tests/results/${encodeURIComponent(attemptId)}`);
  usePageSEO({ title: "Test result", description: "Your mock test result.", path: `/tests/result/${attemptId}`, noindex: true });
  if (r.loading && !r.data) return <Page narrow={620}><Loading /></Page>;
  if (r.error) return <Page narrow={620}><ErrorNote error={r.error} onRetry={r.reload} /></Page>;
  return <Result r={r.data} />;
}

const yours = (a) => (!a || a.empty ? "Not answered" : a.options?.length ? a.options.join(", ") : a.number !== undefined ? String(a.number) : "Not answered");

/** Follows the result while code is being judged. Network errors are tried again. */
function useJudged(first) {
  const [r, setR] = useState(first);
  const id = r.result?.attemptId;
  const judging = !!r.result?.judging;
  useEffect(() => {
    if (!judging) return;
    let on = true;
    let timer;
    const tick = async () => {
      try {
        const next = await get(`/tests/results/${id}`);
        if (on) setR(next);
      } catch {
        /* next round */
      }
      if (on) timer = setTimeout(tick, 3000);
    };
    timer = setTimeout(tick, 3000);
    return () => {
      on = false;
      clearTimeout(timer);
    };
  }, [id, judging]);
  return r;
}

const OUTCOME = {
  CORRECT: ["good", "free", "Correct"],
  WRONG: ["bad", "adv", "Wrong"],
  UNATTEMPTED: ["", "draft", "Not answered"],
  PENDING: ["", "med", "Checking"],
};

function Result({ r: first }) {
  const r = useJudged(first);
  const res = r.result || {};
  return (
    <Page narrow={980}>
      <Link className="linkish" to="/tests">
        ← All tests
      </Link>
      <div className="panel res-head" style={{ marginTop: 12 }}>
        <div>
          <span className="eyebrow">Result</span>
          <h1 style={{ fontSize: 28, margin: "8px 0 4px" }}>{res.testTitle}</h1>
          {res.judging && (
            <p className="note" role="status" style={{ margin: "0 0 4px" }}>
              Checking your code: {res.pending} question{res.pending === 1 ? "" : "s"} left. This page updates by itself; your score can still go up.
            </p>
          )}
          {r.rank && !res.judging && (
            <p className="note" style={{ margin: 0 }}>
              Rank {r.rank} of {r.participants}
            </p>
          )}
        </div>
        <div className="res-score">
          <b>{Math.round(res.percentage ?? 0)}%</b>
          <span>
            {res.score}/{res.maxScore} marks{res.judging ? " so far" : ""}
          </span>
        </div>
      </div>
      <div className="dash-stats">
        <div className="dash-stat">
          <CheckCircle2 className="h-5 w-5" />
          <b>{res.correct}</b>
          <span>correct</span>
        </div>
        <div className="dash-stat">
          <XCircle className="h-5 w-5" />
          <b>{res.wrong}</b>
          <span>wrong</span>
        </div>
        <div className="dash-stat">
          <MinusCircle className="h-5 w-5" />
          <b>{res.unattempted}</b>
          <span>not answered</span>
        </div>
        <div className="dash-stat">
          <Clock className="h-5 w-5" />
          <b>{Math.round(res.accuracy ?? 0)}%</b>
          <span>accuracy</span>
        </div>
      </div>
      {(res.topics || []).length > 0 && (
        <section className="panel">
          <h3 className="dash-h">By topic</h3>
          <ul className="usage">
            {res.topics.map((t) => (
              <li key={`${t.subject}/${t.topic}`}>
                <div className="usage-top">
                  <b>
                    {t.topic || "Other questions"} {t.subject && <small style={{ color: "var(--color-fg-faint)", fontWeight: 400 }}>· {t.subject}</small>}
                  </b>
                  <span>
                    {t.correct}/{t.total}
                  </span>
                </div>
                <div className="meter">
                  <i style={{ width: `${t.total ? Math.round((t.correct / t.total) * 100) : 0}%` }} />
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}
      {(r.solutions || []).length > 0 && (
        <section style={{ marginTop: 20 }}>
          <h3 style={{ fontSize: 20 }}>Solutions</h3>
          {r.solutions.map((s, n) => (
            <div key={s.questionId} className={`panel sol ${OUTCOME[s.outcome]?.[0] || ""}`}>
              <div className="row" style={{ justifyContent: "space-between" }}>
                <b>Question {n + 1}</b>
                <span className={`tag ${OUTCOME[s.outcome]?.[1] || "draft"}`}>
                  {OUTCOME[s.outcome]?.[2] || label(s.outcome)}
                  {s.outcome !== "PENDING" && ` · ${s.marks} marks`}
                </span>
              </div>
              <p className="att-text">{s.text}</p>
              {(s.options || []).length > 0 && (
                <ul className="sol-opts">
                  {s.options.map((o) => (
                    <li key={o.key} className={(s.correctOptions || []).includes(o.key) ? "right" : (s.yourAnswer?.options || []).includes(o.key) ? "wrong" : ""}>
                      <i>{o.key}</i> {o.text}
                    </li>
                  ))}
                </ul>
              )}
              {s.type === "CODING" && <CodeSolution s={s} />}
              {s.type !== "CODING" && <p className="note" style={{ marginBottom: 0 }}>
                Your answer: <b>{yours(s.yourAnswer)}</b>
                {s.correctNumber !== undefined && s.correctNumber !== null && (s.options || []).length === 0 && (
                  <>
                    {" "}
                    · Correct: <b>{s.correctNumber}</b>
                  </>
                )}
              </p>}
              {s.explanation && <p style={{ whiteSpace: "pre-wrap" }}>{s.explanation}</p>}
            </div>
          ))}
        </section>
      )}
    </Page>
  );
}

/** The student's program and how it was judged. */
function CodeSolution({ s }) {
  if (!s.yourAnswer?.code) return <p className="note" style={{ marginBottom: 0 }}>You didn't write code for this question.</p>;
  const j = s.judge;
  return (
    <>
      <p className="note" style={{ marginTop: 0 }}>
        {LANG_NAMES[s.yourAnswer.language] || s.yourAnswer.language}
        {j?.verdict && s.outcome !== "PENDING" && (
          <>
            {" · "}
            <b>{label(j.verdict)}</b> · {j.passedTests}/{j.totalTests} tests passed
          </>
        )}
      </p>
      <details>
        <summary className="linkish">Show your code</summary>
        <pre className="out">{s.yourAnswer.code}</pre>
      </details>
      {j?.message && s.outcome !== "PENDING" && <pre className="out">{j.message}</pre>}
    </>
  );
}
