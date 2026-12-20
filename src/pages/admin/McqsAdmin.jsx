import { useState } from "react";
import { ErrorNote, ListState, Pager } from "../../components/DataState";
import McqForm from "../../components/McqForm";
import { del, diffClass, itemsOf, label, put, useData } from "../../lib/data";
import { useAct } from "../../lib/useAct";

// Admin list of MCQs (/admin/mcqs): review, publish, edit, delete. An admin gets only those of
// their batches. ARCHIVED ("for tests only") hides a question from practice but not from tests.

const VIEWS = [
  ["PENDING_REVIEW", "In review"],
  ["PUBLISHED", "Published"],
  ["ARCHIVED", "For tests only"],
  ["REJECTED", "Rejected"],
];

export default function McqsAdmin({ isSuper, batches, status, setStatus, batchId }) {
  const [page, setPage] = useState(0);
  const list = useData("/admin/mcqs", { status, batchId, page, size: 30 });
  const [open, setOpen] = useState(null);
  const [editing, setEditing] = useState(null);
  const [note, setNote] = useState("");
  const [forBatch, setForBatch] = useState("");
  const a = useAct();
  const toggle = (id) => {
    setOpen(open === id ? null : id);
    setNote("");
    setForBatch("");
  };
  const decide = (m, s) =>
    a.run(
      m.id + s,
      () => put(`/admin/mcqs/${m.id}/status`, { status: s, note: note.trim() || undefined, batchId: (s === "PUBLISHED" && forBatch) || undefined }),
      () => (toggle(m.id), list.reload()),
    );
  const remove = (m) => confirm("Delete this MCQ? Tests that already use it keep their copy.") && a.run(m.id + "del", () => del(`/admin/mcqs/${m.id}`), () => (toggle(m.id), list.reload()));
  const audience = (m) => (m.batchId ? `batch ${batches.find((b) => b.id === m.batchId)?.name || ""}` : m.status === "PUBLISHED" || m.status === "ARCHIVED" ? "everyone" : "no batch yet");

  if (editing)
    return (
      <>
        <button type="button" className="linkish" onClick={() => setEditing(null)}>
          ← Back to the list
        </button>
        <McqForm admin superAdmin={isSuper} initial={editing} intro="Tests that already use this question keep the version they were made with." onDone={() => (setEditing(null), list.reload())} />
      </>
    );
  return (
    <>
      <div className="pick" style={{ marginBottom: 12 }}>
        {VIEWS.map(([s, t]) => (
          <button key={s} type="button" className={`chip${status === s ? " on" : ""}`} onClick={() => (setStatus(s), setPage(0))}>
            {t}
          </button>
        ))}
      </div>
      <ErrorNote error={a.err} />
      <ListState state={list} items={itemsOf(list.data)} empty="Nothing here">
        {(items) => (
          <ul className="mini">
            {items.map((m) => (
              <li key={m.id}>
                <div className="mini-row">
                  <span>
                    <b>{m.question}</b>
                    <small>
                      <span className={`tag ${diffClass(m.difficulty)}`}>{label(m.difficulty)}</span> {(m.topics || []).join(", ")} · by {m.authorName} · {m.options.length} options · {audience(m)}
                    </small>
                  </span>
                  <button type="button" className="btn ghost sm" onClick={() => toggle(m.id)}>
                    {open === m.id ? "Close" : "Review"}
                  </button>
                </div>
                {open === m.id && (
                  <div className="work-form">
                    <ul className="sol-opts">
                      {m.options.map((o) => (
                        <li key={o.key} className={m.correctOptions.includes(o.key) ? "right" : ""}>
                          <i>{o.key}</i> {o.text}
                        </li>
                      ))}
                    </ul>
                    {m.explanation && <p style={{ whiteSpace: "pre-wrap", margin: 0 }}>Explanation: {m.explanation}</p>}
                    <input className="inp" placeholder="Note to the author (optional)" value={note} onChange={(e) => setNote(e.target.value)} maxLength={2000} />
                    {m.status !== "PUBLISHED" && !m.batchId && (isSuper || batches.length > 1) && (
                      <select className="inp" value={forBatch} onChange={(e) => setForBatch(e.target.value)} aria-label="Publish for">
                        <option value="">{isSuper ? "Publish for every student" : "Publish for the batch of the student"}</option>
                        {batches.map((b) => (
                          <option key={b.id} value={b.id}>
                            Publish for batch {b.name}
                          </option>
                        ))}
                      </select>
                    )}
                    <div className="row">
                      {m.status !== "PUBLISHED" && (
                        <button type="button" className="btn sm" disabled={!!a.busy} onClick={() => decide(m, "PUBLISHED")}>
                          Publish
                        </button>
                      )}
                      {m.status === "PUBLISHED" && (
                        <button type="button" className="btn ghost sm" disabled={!!a.busy} onClick={() => decide(m, "ARCHIVED")} title="Students can't practise it, but tests can use it">
                          Keep for tests only
                        </button>
                      )}
                      {m.status === "PENDING_REVIEW" && (
                        <button type="button" className="btn ghost sm" disabled={!!a.busy} onClick={() => decide(m, "REJECTED")}>
                          Reject
                        </button>
                      )}
                      <button type="button" className="btn ghost sm" disabled={!!a.busy} onClick={() => setEditing(m)}>
                        Edit
                      </button>
                      <button type="button" className="btn ghost sm" disabled={!!a.busy} onClick={() => remove(m)}>
                        Delete
                      </button>
                    </div>
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}
      </ListState>
      <Pager data={list.data} page={page} setPage={setPage} />
    </>
  );
}
