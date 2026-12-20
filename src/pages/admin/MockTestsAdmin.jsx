import { useState } from "react";
import { Link } from "react-router-dom";
import { Trash2 } from "lucide-react";
import { ErrorNote, ListState, Loading, Pager, Status } from "../../components/DataState";
import QuestionForm from "../../components/QuestionForm";
import { del, diffClass, itemsOf, label, post, put, useData } from "../../lib/data";
import { useAct } from "../../lib/useAct";

// Mock tests on the data service (/admin/tests). A test can mix MCQs and coding problems.
// Questions come from the question bank (Problems tab) or are written here, which also adds
// them to the bank. MCQs are copied into the test, coding problems are linked.

const TYPES = ["TOPIC", "CHAPTER", "SUBJECT", "FULL_LENGTH", "PREVIOUS_YEAR"];
const MAX_CODING = 10; // the server's limit per test

export default function MockTestsAdmin({ me }) {
  const isSuper = me.role === "SUPERADMIN";
  const [page, setPage] = useState(0);
  const [openId, setOpenId] = useState(null); // test id, or "new"
  const list = useData("/admin/tests", { page, size: 30 });
  const batches = useData("/admin/batches", { size: 100 });
  const batchItems = itemsOf(batches.data);
  const batchName = (id) => batchItems.find((b) => b.id === id)?.name || "";
  const back = () => {
    setOpenId(null);
    list.reload();
  };

  if (openId)
    return (
      <>
        <button type="button" className="linkish" onClick={back}>
          ← All tests
        </button>
        {openId === "new" ? (
          <TestForm isSuper={isSuper} batches={batchItems} onSaved={(t) => setOpenId(t.id)} />
        ) : (
          <TestEditor key={openId} id={openId} isSuper={isSuper} batches={batchItems} onDeleted={back} />
        )}
      </>
    );
  return (
    <section className="panel">
      <div className="row" style={{ justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
        <p className="note" style={{ margin: 0 }}>Timed tests. One test can have MCQs and coding problems together.</p>
        <button type="button" className="btn sm" onClick={() => setOpenId("new")}>
          + Create a test
        </button>
      </div>
      <ErrorNote error={batches.error} onRetry={batches.reload} />
      <ListState state={list} items={itemsOf(list.data)} empty="No tests yet" emptyText="Create one, then add MCQs and coding problems to it.">
        {(items) => (
          <ul className="mini">
            {items.map((t) => (
              <li key={t.id} className="mini-row">
                <span>
                  <b>{t.title}</b>
                  <small>
                    {t.durationMinutes} minutes · {t.batchId ? `batch ${batchName(t.batchId)}` : "every student"} · {t.premium ? "needs a plan" : "free"}
                  </small>
                </span>
                <span className="row" style={{ gap: 8, alignItems: "center" }}>
                  <Status value={t.status} />
                  <button type="button" className="btn ghost sm" onClick={() => setOpenId(t.id)}>
                    Open
                  </button>
                </span>
              </li>
            ))}
          </ul>
        )}
      </ListState>
      <Pager data={list.data} page={page} setPage={setPage} />
    </section>
  );
}

// ---- Details -------------------------------------------------------------------------------

function TestForm({ test, isSuper, batches, onSaved }) {
  const [f, setF] = useState({
    title: test?.title || "",
    description: test?.description || "",
    instructions: test?.instructions || "",
    subject: test?.subject || "",
    type: test?.type || "TOPIC",
    durationMinutes: test?.durationMinutes || 30,
    maxAttempts: test?.maxAttempts || "",
    batchId: test?.batchId || "",
    premium: test?.premium ?? false,
    solutionsVisible: test?.solutionsVisible ?? true,
  });
  const [saved, setSaved] = useState(false);
  const a = useAct();
  const change = (k, v) => {
    setSaved(false);
    setF({ ...f, [k]: v });
  };
  const set = (k) => (e) => change(k, e.target.value);
  const fe = a.err?.fieldErrors || {};
  // A test for everybody that already exists can stay that way when an admin edits it.
  const everybody = isSuper || (test && !test.batchId);

  function submit(e) {
    e.preventDefault();
    // Keeps the fields this form does not show (category, exam, availability …).
    const body = {
      ...test,
      ...f,
      title: f.title.trim(),
      description: f.description.trim() || undefined,
      instructions: f.instructions.trim() || undefined,
      subject: f.subject.trim() || undefined,
      durationMinutes: Number(f.durationMinutes),
      maxAttempts: f.maxAttempts ? Number(f.maxAttempts) : undefined,
      batchId: f.batchId || undefined,
      status: test?.status || "DRAFT",
    };
    a.run("save", () => (test ? put(`/admin/tests/${test.id}`, body) : post("/admin/tests", body)), (t) => (setSaved(true), onSaved(t)));
  }
  return (
    <form className="panel" onSubmit={submit}>
      <h3 className="dash-h">{test ? "Details" : "Create a test"}</h3>
      {!test && <p className="note" style={{ marginTop: 0 }}>It starts as a draft. Next you add the questions, then you publish it.</p>}
      <label className="lbl">
        Title
        <input className={`inp${fe.title ? " err" : ""}`} value={f.title} onChange={set("title")} required maxLength={150} />
      </label>
      <div className="two">
        <label className="lbl">
          Who can take it
          <select className="inp" value={f.batchId} onChange={set("batchId")} required={!everybody}>
            <option value="">{everybody ? "Every signed-in student" : "Choose a batch…"}</option>
            {batches.map((b) => (
              <option key={b.id} value={b.id}>
                Batch: {b.name}
              </option>
            ))}
          </select>
        </label>
        <label className="lbl">
          Time in minutes
          <input className="inp" type="number" min="1" max="600" value={f.durationMinutes} onChange={set("durationMinutes")} required />
        </label>
        <label className="lbl">
          Type
          <select className="inp" value={f.type} onChange={set("type")}>
            {TYPES.map((t) => (
              <option key={t} value={t}>
                {label(t)}
              </option>
            ))}
          </select>
        </label>
        <label className="lbl">
          Attempts per student <small>(empty = no limit)</small>
          <input className="inp" type="number" min="1" value={f.maxAttempts} onChange={set("maxAttempts")} />
        </label>
        <label className="lbl">
          Subject (optional)
          <input className="inp" value={f.subject} onChange={set("subject")} maxLength={100} />
        </label>
        <label className="lbl">
          Short description (optional)
          <input className="inp" value={f.description} onChange={set("description")} maxLength={500} />
        </label>
      </div>
      <label className="lbl">
        Instructions (optional)
        <textarea className="inp" rows={3} value={f.instructions} onChange={set("instructions")} maxLength={4000} />
      </label>
      <div className="row" style={{ gap: 18, marginTop: 12 }}>
        <label className="row" style={{ gap: 8, alignItems: "center" }}>
          <input type="checkbox" checked={f.premium} onChange={(e) => change("premium", e.target.checked)} /> Only with a paid plan
        </label>
        <label className="row" style={{ gap: 8, alignItems: "center" }}>
          <input type="checkbox" checked={f.solutionsVisible} onChange={(e) => change("solutionsVisible", e.target.checked)} /> Show solutions with the result
        </label>
      </div>
      <ErrorNote error={a.err} />
      <button type="submit" className="btn" disabled={!!a.busy} style={{ marginTop: 14 }}>
        {a.busy ? "Saving…" : test ? "Save details" : "Create and add questions"}
      </button>
      {saved && test && <span className="note ok" style={{ marginLeft: 10 }}>Saved</span>}
    </form>
  );
}

// ---- One test: status, questions, details --------------------------------------------------

function TestEditor({ id, isSuper, batches, onDeleted }) {
  const test = useData(`/admin/tests/${id}`);
  const questions = useData(`/admin/tests/${id}/questions`);
  const [adding, setAdding] = useState(""); // "", "mcq", "coding" or "new"
  const a = useAct();
  if (test.error) return <ErrorNote error={test.error} onRetry={test.reload} />;
  if (questions.error) return <ErrorNote error={questions.error} onRetry={questions.reload} />;
  if (!test.data || !questions.data) return <Loading />;
  const t = test.data;
  const qs = itemsOf(questions.data);
  const coding = qs.filter((q) => q.type === "CODING").length;
  const marks = qs.reduce((n, q) => n + (q.marks || 0), 0);
  const published = t.status === "PUBLISHED";

  const setStatus = (status) => a.run("status", () => put(`/admin/tests/${id}`, { ...t, status }), test.reload);
  const add = (ref, after) =>
    a.run("add", () => post(`/admin/tests/${id}/questions`, { questions: [{ ...ref, sortOrder: Math.max(0, ...qs.map((q) => q.sortOrder || 0)) + 1 }] }), () => (questions.reload(), after?.()));
  const saveMarks = (q, m) => a.run(q.id, () => put(`/admin/tests/${id}/questions/${q.id}`, { ...q, ...m }), questions.reload);
  const remove = (q) => confirm("Remove this question from the test?") && a.run(q.id, () => del(`/admin/tests/${id}/questions/${q.id}`), questions.reload);
  const removeTest = () => confirm(`Delete "${t.title}" and its questions?`) && a.run("delete", () => del(`/admin/tests/${id}`), onDeleted);

  return (
    <>
      <section className="panel" style={{ marginTop: 10 }}>
        <div className="row" style={{ justifyContent: "space-between", alignItems: "center" }}>
          <div>
            <h3 className="dash-h" style={{ marginBottom: 4 }}>
              {t.title} <Status value={t.status} />
            </h3>
            <p className="note" style={{ margin: 0 }}>
              {qs.length - coding} MCQ{qs.length - coding === 1 ? "" : "s"} · {coding} coding · {marks} marks · {t.durationMinutes} minutes
            </p>
          </div>
          <div className="row" style={{ gap: 8 }}>
            {published && !t.batchId && (
              <Link className="btn ghost sm" to={`/tests/${id}`}>
                Open as a student
              </Link>
            )}
            <button type="button" className="btn sm" disabled={!!a.busy || (!published && !qs.length)} onClick={() => setStatus(published ? "DRAFT" : "PUBLISHED")}>
              {published ? "Unpublish" : "Publish"}
            </button>
            <button type="button" className="btn ghost sm" disabled={!!a.busy} onClick={removeTest}>
              Delete
            </button>
          </div>
        </div>
        {published && <p className="note">Students may be taking this test right now. Changing its questions also changes running attempts.</p>}
        <ErrorNote error={a.err} />

        <ol className="mini" style={{ marginTop: 12 }}>
          {qs.map((q, i) => (
            <li key={q.id} className="mini-row">
              <span>
                <b>
                  {i + 1}. {q.text}
                </b>
                <small>
                  <span className={`tag ${q.type === "CODING" ? "med" : ""}`}>{q.type === "CODING" ? "Coding" : q.type === "NUMERIC" ? "Number" : "MCQ"}</span>{" "}
                  {q.type === "CODING" ? "Students get the code editor" : q.type === "NUMERIC" ? `Answer: ${q.correctNumber}` : `Answer: ${(q.correctOptions || []).join(", ")}`}
                </small>
              </span>
              <Marks key={`${q.marks}-${q.negativeMarks}`} q={q} busy={!!a.busy} onSave={(m) => saveMarks(q, m)} onRemove={() => remove(q)} />
            </li>
          ))}
        </ol>
        {!qs.length && <p className="note">No questions yet. Add MCQs, coding problems or both.</p>}

        <div className="pick" style={{ marginTop: 12 }}>
          {[
            ["mcq", "+ MCQ from the bank"],
            ["coding", "+ Coding problem from the bank"],
            ["new", "+ Write a new question"],
          ].map(([k, text]) => (
            <button key={k} type="button" className={`chip${adding === k ? " on" : ""}`} aria-pressed={adding === k} onClick={() => setAdding(adding === k ? "" : k)}>
              {text}
            </button>
          ))}
        </div>
        {(adding === "mcq" || adding === "coding") && (
          <BankPicker key={adding} kind={adding} test={t} used={qs} busy={!!a.busy} full={adding === "coding" && coding >= MAX_CODING} onAdd={add} />
        )}
      </section>
      {adding === "new" && (
        <div style={{ marginTop: 14 }}>
          <QuestionForm
            kind="mcq"
            admin
            superAdmin={isSuper}
            batchId={t.batchId || ""}
            codingIntro="It is saved under Problems and added to this test. Students can also practise it there, unless you keep it for tests only."
            mcqIntro="It is saved under Problems and added to this test. Students can also practise it there, unless you keep it for tests only."
            onDone={(saved, kind) => add(kind === "mcq" ? { mcqId: saved.id, marks: 1 } : { problemId: saved.id, marks: 10 }, () => setAdding(""))}
          />
        </div>
      )}
      <div style={{ marginTop: 14 }}>
        <TestForm key={t.updatedAt} test={t} isSuper={isSuper} batches={batches} onSaved={test.reload} />
      </div>
    </>
  );
}

function Marks({ q, busy, onSave, onRemove }) {
  const [marks, setMarks] = useState(q.marks ?? 1);
  const [negative, setNegative] = useState(q.negativeMarks ?? 0);
  const changed = Number(marks) !== (q.marks ?? 1) || Number(negative) !== (q.negativeMarks ?? 0);
  return (
    <span className="row" style={{ gap: 6, alignItems: "center", flexWrap: "nowrap", flexDirection: "row" }}>
      <label className="q-marks">
        Marks
        <input className="inp" type="number" min="0" step="0.25" value={marks} onChange={(e) => setMarks(e.target.value)} />
      </label>
      <label className="q-marks">
        If wrong −
        <input className="inp" type="number" min="0" step="0.25" value={negative} onChange={(e) => setNegative(e.target.value)} />
      </label>
      {changed && (
        <button type="button" className="btn sm" disabled={busy || marks === "" || negative === ""} onClick={() => onSave({ marks: Number(marks), negativeMarks: Number(negative) })}>
          Save
        </button>
      )}
      <button type="button" className="ib danger" aria-label="Remove from the test" disabled={busy} onClick={onRemove}>
        <Trash2 className="h-4 w-4" />
      </button>
    </span>
  );
}

/** Published questions and those kept for tests only, as far as they fit the audience of the test. */
function BankPicker({ kind, test, used, busy, full, onAdd }) {
  const mcq = kind === "mcq";
  const [q, setQ] = useState("");
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("PUBLISHED");
  const list = useData(mcq ? "/admin/mcqs" : "/admin/problems", { status, q: query, size: 100 });
  const fits = itemsOf(list.data).filter((x) => !x.batchId || x.batchId === test.batchId);
  const taken = new Set(used.map((x) => (mcq ? x.mcqId : x.problemId)).filter(Boolean));
  return (
    <div className="work-form">
      <form
        className="row"
        style={{ gap: 8 }}
        onSubmit={(e) => {
          e.preventDefault();
          setQuery(q.trim());
        }}
      >
        <input className="inp" style={{ flex: 1, minWidth: 180 }} value={q} onChange={(e) => setQ(e.target.value)} placeholder={`Search ${mcq ? "MCQs" : "coding problems"} and press Enter`} aria-label="Search the question bank" />
        <select className="inp" style={{ width: "auto" }} value={status} onChange={(e) => setStatus(e.target.value)} aria-label="Status">
          <option value="PUBLISHED">Published</option>
          <option value="ARCHIVED">For tests only</option>
        </select>
      </form>
      {full && <p className="note" style={{ margin: 0 }}>A test can have {MAX_CODING} coding problems at most.</p>}
      <ListState state={list} items={fits} empty="No question fits" emptyText={test.batchId ? "Add questions for this batch or for everyone first." : "Questions of a batch can only be used in tests for that batch."}>
        {(items) => (
          <ul className="mini bank">
            {items.map((x) => (
              <li key={x.id} className="mini-row">
                <span>
                  <b>{mcq ? x.question : x.title}</b>
                  <small>
                    <span className={`tag ${diffClass(x.difficulty)}`}>{label(x.difficulty)}</span> {(x.topics || []).join(", ")}
                  </small>
                </span>
                <button type="button" className="btn ghost sm" disabled={busy || full || taken.has(x.id)} onClick={() => onAdd(mcq ? { mcqId: x.id, marks: 1 } : { problemId: x.id, marks: 10 })}>
                  {taken.has(x.id) ? "Added" : "Add"}
                </button>
              </li>
            ))}
          </ul>
        )}
      </ListState>
    </div>
  );
}
