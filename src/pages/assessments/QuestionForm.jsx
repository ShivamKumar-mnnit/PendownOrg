import { useState } from "react";
import { Library, Trash2 } from "lucide-react";
import { Empty, ErrorNote, Loading, Pager } from "../../components/DataState";
import { TYPES, num, useAssess } from "../../lib/assessments";
import { itemsOf } from "../../lib/data";
import { Modal } from "./parts";

// One question of an assessment: new, changed, or copied from the question bank. The marks of the
// test cases of a coding question have to add up to the marks of the question; the form shows
// what is missing while the numbers are typed.

const KEYS = "ABCDEFGHIJ".split("");
const MAX_CASES = 10;
const MAX_EXAMPLES = 5;
const round = (n) => Math.round(n * 100) / 100;
const value = (s) => Number(s) || 0;

const EMPTY = { type: "SINGLE_CHOICE", title: "", text: "", marks: "", imageUrl: "", inputFormat: "", outputFormat: "", constraints: "", starterCode: undefined, sourceId: undefined };
const emptyOptions = () => [0, 1, 2, 3].map(() => ({ text: "", correct: false }));
const emptyCase = () => ({ input: "", expectedOutput: "", marks: "", visible: false });

function stateOf(q) {
  return {
    f: q ? Object.fromEntries(Object.keys(EMPTY).map((k) => [k, k === "marks" ? (q.marks ? String(q.marks) : "") : (q[k] ?? EMPTY[k])])) : EMPTY,
    options: q?.options?.length ? q.options.map((o) => ({ text: o.text, correct: !!q.correctOptions?.includes(o.key) })) : emptyOptions(),
    examples: q?.examples?.length ? q.examples.map((x) => ({ input: x.input || "", output: x.output || "", explanation: x.explanation })) : [{ input: "", output: "" }],
    cases: q?.testCases?.length ? q.testCases.map((x) => ({ input: x.input || "", expectedOutput: x.expectedOutput || "", marks: x.marks ? String(x.marks) : "", visible: !!x.visible })) : [emptyCase(), emptyCase()],
  };
}

/** 10 marks on 3 test cases: 3.33, 3.33, 3.34 */
function split(total, count) {
  const each = Math.floor((total / count) * 100) / 100;
  return Array.from({ length: count }, (_, i) => String(i === count - 1 ? round(total - each * (count - 1)) : each));
}

/**
 * @param buttons [{ id, text, ghost }] The submit buttons. `onSave(body, id)` gets the one that was pressed.
 * @param onBlank Called instead of onSave when nothing was typed (for "Finish").
 */
export default function QuestionForm({ initial, number, buttons, onSave, onBlank, onDirty, children }) {
  const [s, setS] = useState(() => stateOf(initial));
  const [busy, setBusy] = useState("");
  const [err, setErr] = useState(null);
  const [problem, setProblem] = useState("");
  const [bank, setBank] = useState(false);
  const { f, options, examples, cases } = s;
  const coding = f.type === "CODING";
  const many = f.type === "MULTIPLE_CHOICE";
  const fe = err?.fieldErrors || {};

  function change(next) {
    setS((x) => ({ ...x, ...next }));
    setProblem("");
    onDirty?.(true);
  }
  const set = (k) => (e) => change({ f: { ...f, [k]: e.target.value } });
  function setType(type) {
    const first = options.findIndex((o) => o.correct);
    change({ f: { ...f, type }, options: type === "SINGLE_CHOICE" ? options.map((o, i) => ({ ...o, correct: i === first })) : options });
  }
  const edit = (list, name, i, next) => change({ [name]: list.map((x, j) => (j === i ? { ...x, ...next } : x)) });
  const mark = (i) => change({ options: options.map((o, j) => (j === i ? { ...o, correct: many ? !o.correct : true } : many ? o : { ...o, correct: false })) });

  const total = value(f.marks);
  const given = round(cases.reduce((sum, c) => sum + value(c.marks), 0));
  const tally = round(total - given);

  function body() {
    const base = { type: f.type, title: f.title.trim() || undefined, text: f.text.trim(), marks: total, imageUrl: f.imageUrl.trim() || undefined, sourceId: f.sourceId };
    if (!coding) {
      const filled = options.filter((o) => o.text.trim()).map((o, i) => ({ key: KEYS[i], text: o.text.trim(), correct: o.correct }));
      return { ...base, options: filled.map(({ key, text }) => ({ key, text })), correctOptions: filled.filter((o) => o.correct).map((o) => o.key) };
    }
    return {
      ...base,
      inputFormat: f.inputFormat.trim() || undefined,
      outputFormat: f.outputFormat.trim() || undefined,
      constraints: f.constraints.trim() || undefined,
      starterCode: f.starterCode,
      examples: examples.filter((x) => x.input || x.output),
      testCases: cases.map((c) => ({ input: c.input, expectedOutput: c.expectedOutput, marks: value(c.marks), visible: !!c.visible })),
    };
  }
  function check(b) {
    if (!b.text) return "Write the question.";
    if (!(b.marks > 0)) return "Give the question a score.";
    if (!coding) {
      if (b.options.length < 2) return "Write at least two options.";
      return b.correctOptions.length ? "" : many ? "Mark the correct options." : "Mark the correct option.";
    }
    if (!b.title) return "Give the coding question a title.";
    if (cases.some((c) => !c.expectedOutput)) return "Every test case needs an expected output. Remove the ones you don't need.";
    if (tally) return tally > 0 ? `The test cases are ${num(tally)} marks short of ${num(total)}.` : `The test cases are ${num(-tally)} marks over ${num(total)}.`;
    return "";
  }
  async function submit(e) {
    e.preventDefault();
    const id = e.nativeEvent.submitter?.value || buttons[0].id;
    const blank = !f.text.trim() && !f.title.trim() && options.every((o) => !o.text.trim());
    if (blank && onBlank?.(id)) return;
    const b = body();
    const wrong = check(b);
    setProblem(wrong);
    if (wrong) return;
    setBusy(id);
    setErr(null);
    try {
      await onSave(b, id);
    } catch (x) {
      setErr(x);
    }
    setBusy("");
  }
  function take(q) {
    setS(stateOf({ ...q, marks: 0, testCases: (q.testCases || []).slice(0, MAX_CASES) }));
    setErr(null);
    setProblem("");
    setBank(false);
    onDirty?.(true);
  }

  return (
    <form className="panel qf" onSubmit={submit} noValidate>
      <div className="qf-top">
        <h2 className="as-h2">{initial?.id ? `Edit question ${number}` : `Question ${number}`}</h2>
        <button type="button" className="btn ghost sm" onClick={() => setBank(true)}>
          <Library className="h-4 w-4" /> From question bank
        </button>
      </div>
      <div className="qf-row">
        <div className="seg" role="group" aria-label="Type of question" style={{ margin: 0 }}>
          {Object.entries(TYPES).map(([id, text]) => (
            <button key={id} type="button" className={f.type === id ? "on" : ""} aria-pressed={f.type === id} onClick={() => setType(id)}>
              {text}
            </button>
          ))}
        </div>
        <label className="lbl qf-marks">
          Score
          <input className={`inp${fe.marks ? " err" : ""}`} type="number" min="0" max="1000" step="any" inputMode="decimal" value={f.marks} onChange={set("marks")} placeholder="10" />
        </label>
      </div>
      <label className="lbl">
        <span>Title {!coding && <small>(optional, the list shows the question without it)</small>}</span>
        <input className="inp" value={f.title} onChange={set("title")} maxLength={150} />
      </label>
      <label className="lbl">
        {coding ? "Problem statement" : "Question"}
        <textarea className={`inp${fe.text ? " err" : ""}`} rows={coding ? 7 : 4} value={f.text} onChange={set("text")} maxLength={20000} />
      </label>

      {!coding ? (
        <>
          <label className="lbl">
            <span>
              Image link <small>(optional)</small>
            </span>
            <input className="inp" type="url" value={f.imageUrl} onChange={set("imageUrl")} maxLength={500} placeholder="https://" />
          </label>
          <fieldset className="pairs">
            <legend>Options (mark the correct {many ? "ones" : "one"})</legend>
            {options.map((o, i) => (
              <div key={i} className="mcq-edit">
                <input type={many ? "checkbox" : "radio"} name="correct" checked={o.correct} onChange={() => mark(i)} aria-label={`Option ${KEYS[i]} is correct`} />
                <b>{KEYS[i]}</b>
                <input className="inp" value={o.text} onChange={(e) => edit(options, "options", i, { text: e.target.value })} maxLength={2000} placeholder={`Option ${KEYS[i]}`} aria-label={`Option ${KEYS[i]}`} />
                <button type="button" className="ib danger" aria-label={`Remove option ${KEYS[i]}`} disabled={options.length <= 2} onClick={() => change({ options: options.filter((_, j) => j !== i) })}>
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            ))}
            {options.length < KEYS.length && (
              <button type="button" className="linkish" onClick={() => change({ options: [...options, { text: "", correct: false }] })}>
                + Add an option
              </button>
            )}
          </fieldset>
        </>
      ) : (
        <>
          <div className="two">
            <label className="lbl">
              Input format
              <textarea className="inp" rows={2} value={f.inputFormat} onChange={set("inputFormat")} maxLength={4000} />
            </label>
            <label className="lbl">
              Output format
              <textarea className="inp" rows={2} value={f.outputFormat} onChange={set("outputFormat")} maxLength={4000} />
            </label>
          </div>
          <label className="lbl">
            Constraints
            <textarea className="inp" rows={2} value={f.constraints} onChange={set("constraints")} maxLength={4000} />
          </label>
          <fieldset className="pairs">
            <legend>Examples (shown to students)</legend>
            {examples.map((x, i) => (
              <div key={i} className="pair">
                <textarea className="inp mono" rows={2} placeholder="Input" aria-label={`Example input ${i + 1}`} value={x.input} onChange={(e) => edit(examples, "examples", i, { input: e.target.value })} />
                <textarea className="inp mono" rows={2} placeholder="Output" aria-label={`Example output ${i + 1}`} value={x.output} onChange={(e) => edit(examples, "examples", i, { output: e.target.value })} />
                <button type="button" className="ib danger" aria-label={`Remove example ${i + 1}`} disabled={examples.length <= 1} onClick={() => change({ examples: examples.filter((_, j) => j !== i) })}>
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            ))}
            {examples.length < MAX_EXAMPLES && (
              <button type="button" className="linkish" onClick={() => change({ examples: [...examples, { input: "", output: "" }] })}>
                + Add an example
              </button>
            )}
          </fieldset>
          <fieldset className="pairs">
            <legend>Test cases with marks</legend>
            <p className="note" style={{ margin: "0 0 10px" }}>
              Tick <b>Show</b> to let students see the input and expected output of a test case. Of the others they only see whether their code passed.
            </p>
            <div className="qf-cases names" aria-hidden="true">
              <span>Input</span>
              <span>Expected output</span>
              <span>Marks</span>
              <span>Show</span>
              <span />
            </div>
            {cases.map((c, i) => (
              <div key={i} className="qf-cases">
                <textarea className="inp mono" rows={2} aria-label={`Test input ${i + 1}`} value={c.input} onChange={(e) => edit(cases, "cases", i, { input: e.target.value })} />
                <textarea className="inp mono" rows={2} aria-label={`Expected output ${i + 1}`} value={c.expectedOutput} onChange={(e) => edit(cases, "cases", i, { expectedOutput: e.target.value })} />
                <input className="inp" type="number" min="0" step="any" inputMode="decimal" aria-label={`Marks of test ${i + 1}`} value={c.marks} onChange={(e) => edit(cases, "cases", i, { marks: e.target.value })} />
                <label className="qf-show" title="Students see this test case">
                  <input type="checkbox" checked={!!c.visible} onChange={(e) => edit(cases, "cases", i, { visible: e.target.checked })} aria-label={`Show test ${i + 1} to students`} />
                  <span>Show</span>
                </label>
                <button type="button" className="ib danger" aria-label={`Remove test ${i + 1}`} disabled={cases.length <= 1} onClick={() => change({ cases: cases.filter((_, j) => j !== i) })}>
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            ))}
            <div className="qf-tally">
              {cases.length < MAX_CASES && (
                <button type="button" className="linkish" onClick={() => change({ cases: [...cases, emptyCase()] })}>
                  + Add a test case
                </button>
              )}
              <button type="button" className="linkish" disabled={!total} onClick={() => { const m = split(total, cases.length); change({ cases: cases.map((c, i) => ({ ...c, marks: m[i] })) }); }}>
                Split marks equally
              </button>
              <span className={`tag ${total && !tally ? "free" : "med"}`} role="status">
                {num(given)} of {num(total)} marks{total && !tally ? " ✓" : tally > 0 ? `, ${num(tally)} left` : tally < 0 ? `, ${num(-tally)} too many` : ""}
              </span>
            </div>
          </fieldset>
        </>
      )}

      {problem && (
        <p className="note bad" role="alert">
          {problem}
        </p>
      )}
      <ErrorNote error={err} />
      <div className="qf-foot">
        {children}
        <span style={{ flex: 1 }} />
        {buttons.map((b) => (
          <button key={b.id} type="submit" value={b.id} className={`btn${b.ghost ? " ghost" : ""}`} disabled={!!busy}>
            {busy === b.id ? "Saving…" : b.text}
          </button>
        ))}
      </div>
      {bank && <Bank coding={coding} onPick={take} onClose={() => setBank(false)} />}
    </form>
  );
}

/** Search in the questions of the data service. A chosen one is copied into the form. */
function Bank({ coding, onPick, onClose }) {
  const [kind, setKind] = useState(coding ? "problems" : "mcqs");
  const [q, setQ] = useState("");
  const [page, setPage] = useState(0);
  const list = useAssess(`/admin/question-bank/${kind}`, { q: q.trim(), page, size: 10 });
  const items = itemsOf(list.data);
  return (
    <Modal title="Question bank" onClose={onClose} wide={680}>
      <div className="qf-row">
        <div className="seg" style={{ margin: 0 }}>
          {[["mcqs", "MCQs"], ["problems", "Coding problems"]].map(([id, text]) => (
            <button key={id} type="button" className={kind === id ? "on" : ""} aria-pressed={kind === id} onClick={() => { setKind(id); setPage(0); }}>
              {text}
            </button>
          ))}
        </div>
        <input className="inp" style={{ flex: 1, minWidth: 160 }} type="search" placeholder="Search" aria-label="Search the question bank" value={q} onChange={(e) => { setQ(e.target.value); setPage(0); }} onKeyDown={(e) => e.key === "Enter" && e.preventDefault()} />
      </div>
      <p className="note">The question is copied. You set the marks, and can change the copy without changing the bank.</p>
      <ErrorNote error={list.error} onRetry={list.reload} />
      {list.loading && !list.data ? (
        <Loading />
      ) : !items.length && !list.error ? (
        <Empty title="Nothing found">Try another search, or write the question yourself.</Empty>
      ) : (
        <ul className="qf-bank">
          {items.map((x) => (
            <li key={x.sourceId}>
              <span>
                <b>{x.title || x.text}</b>
                <small>{[TYPES[x.type], x.difficulty?.toLowerCase(), ...(x.topics || [])].filter(Boolean).join(" · ")}</small>
              </span>
              <button type="button" className="btn ghost sm" onClick={() => onPick(x)}>
                Use
              </button>
            </li>
          ))}
        </ul>
      )}
      <Pager data={list.data} page={page} setPage={setPage} />
    </Modal>
  );
}
