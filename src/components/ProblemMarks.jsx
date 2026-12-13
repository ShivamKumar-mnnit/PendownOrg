import { useEffect, useState } from "react";
import { Bookmark, BookmarkCheck, CheckCircle2, Circle, FileText, NotebookPen, X } from "lucide-react";
import { ErrorNote, Loading } from "./DataState";
import { del, put, useData } from "../lib/data";
import { useAct } from "../lib/useAct";

// What a student keeps about a problem: done tick, bookmark and a private note, plus the
// LeetCode link and the editorial. Every call answers the new marks of the problem.

/** Puts an answer of the server over a problem. A deleted note is missing in the answer. */
export const withMarks = (p, marks) => (marks ? { ...p, note: undefined, ...marks } : p);

function Modal({ title, onClose, children }) {
  useEffect(() => {
    const onKey = (e) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);
  return (
    <div className="modal-back" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal panel" role="dialog" aria-modal="true" aria-label={title}>
        <h3>{title}</h3>
        <button type="button" className="ib modal-x" aria-label="Close" onClick={onClose}>
          <X className="h-4 w-4" />
        </button>
        {children}
      </div>
    </div>
  );
}

/** Problems accepted by the judge stay done; others can be ticked by hand, for example after LeetCode. */
export function DoneTick({ p, onChange }) {
  const a = useAct();
  const text = p.solved ? "Solved" : p.done ? "Done. Click to remove the tick" : "Mark as done";
  return (
    <button
      type="button"
      className={`pr-tick${p.done ? " on" : ""}`}
      disabled={p.solved || !!a.busy}
      aria-pressed={!!p.done}
      aria-label={text}
      title={a.err?.message || text}
      onClick={() => a.run("done", () => (p.done ? del : put)(`/problems/${p.id}/done`), onChange)}
    >
      {p.done ? <CheckCircle2 className="h-5 w-5" /> : <Circle className="h-5 w-5" />}
    </button>
  );
}

export function ProblemMarks({ p, onChange }) {
  const [open, setOpen] = useState("");
  const a = useAct();
  const noteText = p.note ? "Your note" : "Add a note";
  return (
    <span className="pr-acts">
      {p.leetcodeUrl && (
        <a className="ib lc" href={p.leetcodeUrl} target="_blank" rel="noopener noreferrer" title="Practise on LeetCode" aria-label="Practise on LeetCode">
          LC
        </a>
      )}
      {(p.hasEditorial || p.editorial) && (
        <button type="button" className="ib" title="Editorial" aria-label="Editorial" onClick={() => setOpen("editorial")}>
          <FileText className="h-4 w-4" />
        </button>
      )}
      <button type="button" className={`ib${p.note ? " on" : ""}`} title={noteText} aria-label={noteText} onClick={() => setOpen("note")}>
        <NotebookPen className="h-4 w-4" />
      </button>
      <button
        type="button"
        className={`ib${p.bookmarked ? " on" : ""}`}
        disabled={!!a.busy}
        aria-pressed={!!p.bookmarked}
        aria-label="Bookmark"
        title={a.err?.message || (p.bookmarked ? "Remove bookmark" : "Bookmark")}
        onClick={() => a.run("bookmark", () => (p.bookmarked ? del : put)(`/problems/${p.id}/bookmark`), onChange)}
      >
        {p.bookmarked ? <BookmarkCheck className="h-4 w-4" /> : <Bookmark className="h-4 w-4" />}
      </button>
      {open === "note" && <Note p={p} onChange={onChange} onClose={() => setOpen("")} />}
      {open === "editorial" && <Editorial p={p} onClose={() => setOpen("")} />}
    </span>
  );
}

function Note({ p, onChange, onClose }) {
  const [text, setText] = useState(p.note || "");
  const a = useAct();
  const path = `/problems/${p.id}/note`;
  const done = (marks) => {
    onChange(marks);
    onClose();
  };
  return (
    <Modal title={`Note: ${p.title}`} onClose={onClose}>
      <textarea className="inp" rows={7} maxLength={5000} value={text} onChange={(e) => setText(e.target.value)} placeholder="Your idea, the trick, what to revise…" aria-label="Note" autoFocus />
      <p className="note" style={{ fontSize: 13 }}>Only you can see this note.</p>
      <ErrorNote error={a.err} />
      <div className="row">
        <button type="button" className="btn sm" disabled={!!a.busy || !text.trim()} onClick={() => a.run("save", () => put(path, { note: text.trim() }), done)}>
          Save note
        </button>
        {p.note && (
          <button type="button" className="btn ghost sm" disabled={!!a.busy} onClick={() => a.run("delete", () => del(path), done)}>
            Delete note
          </button>
        )}
      </div>
    </Modal>
  );
}

/** The list only says that there is an editorial; the text comes with the problem itself. */
function Editorial({ p, onClose }) {
  const full = useData(p.editorial ? null : `/problems/${p.id}`);
  const text = p.editorial || full.data?.editorial;
  return (
    <Modal title={`Editorial: ${p.title}`} onClose={onClose}>
      {text ? <p style={{ whiteSpace: "pre-wrap" }}>{text}</p> : full.error ? <ErrorNote error={full.error} onRetry={full.reload} /> : <Loading />}
    </Modal>
  );
}
