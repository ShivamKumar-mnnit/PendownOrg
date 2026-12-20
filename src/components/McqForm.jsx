import { useState } from "react";
import { Trash2 } from "lucide-react";
import { ErrorNote } from "./DataState";
import { DIFFS, itemsOf, label, post, put, useData } from "../lib/data";

// Adds an MCQ (POST /mcqs), or changes one (`initial`, admins only). No code is involved, so
// there is no editor and the compiler is not used. Same rules as ProblemForm: students' questions
// wait for an admin; `admin` questions are live at once, for a batch or (super admin) everybody.

const KEYS = "ABCDEFGHIJ".split("");
const MIN_OPTIONS = 2;

const start = (m, batchId) => ({
  question: m?.question || "",
  difficulty: m?.difficulty || "EASY",
  topics: (m?.topics || []).join(", "),
  explanation: m?.explanation || "",
  batchId: m?.batchId || batchId || "",
});
const startOptions = (m) =>
  m ? m.options.map((o) => ({ text: o.text, correct: m.correctOptions.includes(o.key) })) : [0, 1, 2, 3].map(() => ({ text: "", correct: false }));

export default function McqForm({ onDone, intro, admin = false, superAdmin = false, initial, batchId = "" }) {
  const [f, setF] = useState(() => start(initial, batchId));
  const [multiple, setMultiple] = useState(initial?.type === "MULTIPLE_CHOICE");
  const [options, setOptions] = useState(() => startOptions(initial));
  const batches = useData(admin ? "/admin/batches" : null, { size: 100 });
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState(null);
  const [problem, setProblem] = useState("");
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const fe = err?.fieldErrors || {};

  const editText = (i, text) => setOptions(options.map((o, j) => (j === i ? { ...o, text } : o)));
  const mark = (i) => setOptions(options.map((o, j) => (j === i ? { ...o, correct: multiple ? !o.correct : true } : multiple ? o : { ...o, correct: false })));
  function changeType(many) {
    setMultiple(many);
    // Back to one correct answer: keep only the first mark.
    if (!many) {
      const first = options.findIndex((o) => o.correct);
      setOptions(options.map((o, j) => ({ ...o, correct: j === first })));
    }
  }

  async function submit(e) {
    e.preventDefault();
    // Empty rows are left out, so the letters always run A, B, C …
    const filled = options.filter((o) => o.text.trim()).map((o, i) => ({ key: KEYS[i], text: o.text.trim(), correct: o.correct }));
    if (filled.length < MIN_OPTIONS) return setProblem("Write at least two options.");
    if (!filled.some((o) => o.correct)) return setProblem("Mark the correct option.");
    setProblem("");
    setBusy(true);
    setErr(null);
    const body = {
      question: f.question.trim(),
      imageUrl: initial?.imageUrl,
      type: multiple ? "MULTIPLE_CHOICE" : "SINGLE_CHOICE",
      options: filled.map(({ key, text }) => ({ key, text })),
      correctOptions: filled.filter((o) => o.correct).map((o) => o.key),
      explanation: f.explanation.trim() || undefined,
      difficulty: f.difficulty,
      topics: f.topics
        .split(",")
        .map((t) => t.trim())
        .filter(Boolean),
      batchId: (admin && f.batchId) || undefined,
    };
    try {
      const saved = initial ? await put(`/admin/mcqs/${initial.id}`, body) : await post(admin ? "/admin/mcqs" : "/mcqs", body);
      onDone?.(saved);
    } catch (x) {
      setErr(x);
      setBusy(false);
    }
  }

  return (
    <form className="panel" onSubmit={submit}>
      <h3 className="dash-h">{initial ? "Edit the MCQ" : "Add an MCQ"}</h3>
      <p className="note" style={{ marginTop: 0 }}>
        {intro || "A multiple-choice question. Students see the right answer and the explanation once they answer correctly. An admin reviews every question before it goes live."}
      </p>
      <label className="lbl">
        Question
        <textarea className={`inp${fe.question ? " err" : ""}`} rows={4} value={f.question} onChange={set("question")} required maxLength={10000} />
        {fe.question && <small className="bad">{fe.question}</small>}
      </label>
      <div className="two">
        <label className="lbl">
          Correct answers
          <select className="inp" value={multiple ? "many" : "one"} onChange={(e) => changeType(e.target.value === "many")}>
            <option value="one">One option is right</option>
            <option value="many">More than one can be right</option>
          </select>
        </label>
        <label className="lbl">
          Difficulty
          <select className="inp" value={f.difficulty} onChange={set("difficulty")}>
            {DIFFS.map((d) => (
              <option key={d} value={d}>
                {label(d)}
              </option>
            ))}
          </select>
        </label>
      </div>
      <fieldset className="pairs">
        <legend>Options (mark the correct {multiple ? "ones" : "one"})</legend>
        {options.map((o, i) => (
          <div key={i} className="mcq-edit">
            <input type={multiple ? "checkbox" : "radio"} name="mcq-correct" checked={o.correct} onChange={() => mark(i)} aria-label={`Option ${KEYS[i]} is correct`} />
            <b>{KEYS[i]}</b>
            <input className="inp" value={o.text} onChange={(e) => editText(i, e.target.value)} maxLength={2000} placeholder={`Option ${KEYS[i]}`} aria-label={`Option ${KEYS[i]}`} />
            <button type="button" className="ib danger" aria-label={`Remove option ${KEYS[i]}`} disabled={options.length <= MIN_OPTIONS} onClick={() => setOptions(options.filter((_, j) => j !== i))}>
              <Trash2 className="h-4 w-4" />
            </button>
          </div>
        ))}
        {options.length < KEYS.length && (
          <button type="button" className="linkish" onClick={() => setOptions([...options, { text: "", correct: false }])}>
            + Add an option
          </button>
        )}
      </fieldset>
      {admin && (
        <label className="lbl">
          Who sees it
          <select className="inp" value={f.batchId} onChange={set("batchId")} required={!superAdmin}>
            <option value="">{superAdmin ? "Every signed-in student" : "Choose a batch…"}</option>
            {itemsOf(batches.data).map((b) => (
              <option key={b.id} value={b.id}>
                Batch: {b.name}
              </option>
            ))}
          </select>
        </label>
      )}
      <ErrorNote error={batches.error} onRetry={batches.reload} />
      <label className="lbl">
        Topics <small>(comma separated)</small>
        <input className="inp" value={f.topics} onChange={set("topics")} maxLength={200} placeholder="stack, queues" />
      </label>
      <label className="lbl">
        Explanation (optional)
        <textarea className="inp" rows={3} value={f.explanation} onChange={set("explanation")} maxLength={10000} placeholder="Why is this the right answer?" />
      </label>
      {problem && <p className="note bad">{problem}</p>}
      <ErrorNote error={err} />
      <button type="submit" className="btn" disabled={busy} style={{ marginTop: 14 }}>
        {busy ? "Saving…" : "Save MCQ"}
      </button>
    </form>
  );
}
