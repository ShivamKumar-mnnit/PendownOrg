import { useState } from "react";
import { Trash2 } from "lucide-react";
import { ErrorNote } from "./DataState";
import { DIFFS, itemsOf, label, post, useData } from "../lib/data";

// Adds a coding problem (POST /problems). Students' problems stay PENDING_REVIEW until an
// admin publishes them. Test cases are hidden from other users unless ticked "Visible": those
// show under the editor, and students can run them before submitting.
// `admin`: POST /admin/problems, live at once. An admin chooses a batch; only the super admin
// (`superAdmin`) can add a problem for every student.

const emptyPair = (outKey) => ({ input: "", [outKey]: "" });

function Pairs({ rows, setRows, outKey, title, visibility = false }) {
  const edit = (i, k, v) => setRows(rows.map((x, j) => (j === i ? { ...x, [k]: v } : x)));
  return (
    <fieldset className="pairs">
      <legend>{title}</legend>
      {rows.map((r, i) => (
        <div key={i} className="pair" style={visibility ? { gridTemplateColumns: "1fr 1fr auto auto" } : undefined}>
          <textarea className="inp mono" rows={2} placeholder="Input" aria-label={`Input ${i + 1}`} value={r.input} onChange={(e) => edit(i, "input", e.target.value)} />
          <textarea className="inp mono" rows={2} placeholder="Output" aria-label={`Output ${i + 1}`} value={r[outKey]} onChange={(e) => edit(i, outKey, e.target.value)} />
          {visibility && (
            <label style={{ alignSelf: "center", whiteSpace: "nowrap", fontSize: 13, display: "inline-flex", gap: 4, alignItems: "center" }}>
              <input type="checkbox" checked={!!r.visible} onChange={(e) => edit(i, "visible", e.target.checked)} /> Visible
            </label>
          )}
          <button type="button" className="ib danger" aria-label="Remove" disabled={rows.length <= 1} onClick={() => setRows(rows.filter((_, j) => j !== i))}>
            <Trash2 className="h-4 w-4" />
          </button>
        </div>
      ))}
      <button type="button" className="linkish" onClick={() => setRows([...rows, emptyPair(outKey)])}>
        + Add another
      </button>
    </fieldset>
  );
}

export default function ProblemForm({ onDone, intro, admin = false, superAdmin = false, batchId = "" }) {
  const [f, setF] = useState({ title: "", statement: "", difficulty: "EASY", topics: "", inputFormat: "", outputFormat: "", constraints: "", leetcodeUrl: "", editorial: "", batchId });
  const batches = useData(admin ? "/admin/batches" : null, { size: 100 });
  const [examples, setExamples] = useState([emptyPair("output")]);
  const [cases, setCases] = useState([{ ...emptyPair("expectedOutput"), visible: true }, emptyPair("expectedOutput")]);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState(null);
  const [done, setDone] = useState(null);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const fe = err?.fieldErrors || {};

  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    setErr(null);
    try {
      setDone(
        await post(admin ? "/admin/problems" : "/problems", {
          title: f.title.trim(),
          statement: f.statement.trim(),
          difficulty: f.difficulty,
          topics: f.topics
            .split(",")
            .map((t) => t.trim())
            .filter(Boolean),
          inputFormat: f.inputFormat.trim() || undefined,
          outputFormat: f.outputFormat.trim() || undefined,
          constraints: f.constraints.trim() || undefined,
          leetcodeUrl: f.leetcodeUrl.trim() || undefined,
          editorial: f.editorial.trim() || undefined,
          batchId: (admin && f.batchId) || undefined,
          examples: examples.filter((x) => x.input || x.output),
          testCases: cases.filter((x) => x.input || x.expectedOutput).map((x) => ({ ...x, visible: x.visible || undefined })),
        }),
      );
    } catch (x) {
      setErr(x);
    }
    setBusy(false);
  }

  if (done)
    return (
      <div className="panel">
        <p className="note ok" style={{ marginTop: 0 }}>
          “{done.title}” is saved. {done.status === "PUBLISHED" ? done.batchId ? "The batch can see it now." : "It is live." : "It shows to everyone once an admin publishes it."}
        </p>
        <button type="button" className="btn" onClick={() => onDone?.(done)}>
          Done
        </button>
      </div>
    );

  return (
    <form className="panel" onSubmit={submit}>
      <h3 className="dash-h">Add a coding problem</h3>
      <p className="note" style={{ marginTop: 0 }}>
        {intro || "Programs read standard input and print to standard output. An admin reviews every problem before it goes live."}
      </p>
      <div className="two">
        <label className="lbl">
          Title
          <input className={`inp${fe.title ? " err" : ""}`} value={f.title} onChange={set("title")} required maxLength={150} />
          {fe.title && <small className="bad">{fe.title}</small>}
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
          {!superAdmin && <small>Only members of the batch see the problem. Create batches under Batches.</small>}
        </label>
      )}
      <ErrorNote error={batches.error} onRetry={batches.reload} />
      <label className="lbl">
        Description
        <textarea className={`inp${fe.statement ? " err" : ""}`} rows={5} value={f.statement} onChange={set("statement")} required maxLength={10000} />
        {fe.statement && <small className="bad">{fe.statement}</small>}
      </label>
      <div className="two">
        <label className="lbl">
          Input format
          <input className="inp" value={f.inputFormat} onChange={set("inputFormat")} maxLength={1000} />
        </label>
        <label className="lbl">
          Output format
          <input className="inp" value={f.outputFormat} onChange={set("outputFormat")} maxLength={1000} />
        </label>
        <label className="lbl">
          Constraints
          <input className="inp" value={f.constraints} onChange={set("constraints")} maxLength={1000} />
        </label>
        <label className="lbl">
          Topics <small>(comma separated)</small>
          <input className="inp" value={f.topics} onChange={set("topics")} maxLength={200} placeholder="arrays, hashing" />
        </label>
      </div>
      <Pairs rows={examples} setRows={setExamples} outKey="output" title="Examples (shown to students)" />
      <Pairs rows={cases} setRows={setCases} outKey="expectedOutput" visibility title="Test cases (used on submit, at least one; tick Visible to show one to students, the rest stay hidden)" />
      {fe.testCases && <small className="bad">Add at least one test case (ten at most).</small>}
      <label className="lbl">
        LeetCode link (optional)
        <input className={`inp${fe.leetcodeUrl ? " err" : ""}`} type="url" value={f.leetcodeUrl} onChange={set("leetcodeUrl")} maxLength={300} placeholder="https://leetcode.com/problems/two-sum/" />
        {fe.leetcodeUrl && <small className="bad">{fe.leetcodeUrl}</small>}
      </label>
      <label className="lbl">
        Editorial (optional)
        <textarea className={`inp${fe.editorial ? " err" : ""}`} rows={4} value={f.editorial} onChange={set("editorial")} maxLength={20000} placeholder="Explain the solution in words" />
        {fe.editorial && <small className="bad">{fe.editorial}</small>}
      </label>
      <ErrorNote error={err} />
      <button type="submit" className="btn" disabled={busy} style={{ marginTop: 14 }}>
        {busy ? "Saving…" : "Save problem"}
      </button>
    </form>
  );
}
