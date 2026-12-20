import { useState } from "react";
import { CheckCircle2, Search, XCircle } from "lucide-react";
import { ErrorNote, ListState, Pager, Status } from "./DataState";
import { DIFFS, diffClass, itemsOf, label, post, useData } from "../lib/data";
import { useAct } from "../lib/useAct";

// MCQs to practise: choose, check, see the result at once (POST /mcqs/{id}/answer).
// The server sends the right answer and the explanation only after a correct answer.

export default function McqPractice() {
  const [q, setQ] = useState("");
  const [query, setQuery] = useState("");
  const [difficulty, setDifficulty] = useState("");
  const [batchId, setBatchId] = useState("");
  const [page, setPage] = useState(0);
  const list = useData("/mcqs", { q: query, difficulty, batchId, page, size: 20 });
  const batches = itemsOf(useData("/batches/my-batches").data);
  const filtered = !!(query || difficulty || batchId);
  const filter = (set) => (v) => {
    set(v);
    setPage(0);
  };
  return (
    <section style={{ maxWidth: 820 }}>
      <form
        className="pr-filters"
        onSubmit={(e) => {
          e.preventDefault();
          filter(setQuery)(q.trim());
        }}
      >
        <label className="pr-search">
          <Search className="h-4 w-4" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search MCQs and press Enter" aria-label="Search MCQs" />
        </label>
        <div className="pick">
          {["", ...DIFFS].map((d) => (
            <button key={d || "all"} type="button" className={`chip${difficulty === d ? " on" : ""}`} onClick={() => filter(setDifficulty)(d)}>
              {d ? label(d) : "All"}
            </button>
          ))}
          {batches.map((b) => (
            <button key={b.id} type="button" className={`chip${batchId === b.id ? " on" : ""}`} onClick={() => filter(setBatchId)(batchId === b.id ? "" : b.id)}>
              {b.name}
            </button>
          ))}
        </div>
      </form>
      <ListState
        state={list}
        items={itemsOf(list.data)}
        empty={filtered ? "No MCQ matches" : "MCQs are on their way"}
        emptyText={filtered ? "Try another search or filter." : "The Anobyt team is adding questions. Come back soon, or add your own."}
      >
        {(items) => items.map((m) => <McqCard key={m.id} m={m} />)}
      </ListState>
      <Pager data={list.data} page={page} setPage={setPage} />
    </section>
  );
}

function McqCard({ m }) {
  const many = m.type === "MULTIPLE_CHOICE";
  const [chosen, setChosen] = useState(m.solved ? m.correctOptions || [] : []);
  const [result, setResult] = useState(null); // answer to the options chosen right now
  const a = useAct();
  const solved = m.solved || result?.solved;
  const right = result?.correctOptions || (m.solved && !result ? m.correctOptions : null);
  const explanation = result?.explanation || (m.solved ? m.explanation : "");

  function pick(key) {
    setResult(null);
    setChosen(many ? (chosen.includes(key) ? chosen.filter((k) => k !== key) : [...chosen, key]) : [key]);
  }
  return (
    <article className="panel" style={{ marginBottom: 14 }}>
      <div className="row" style={{ gap: 6 }}>
        <span className={`tag ${diffClass(m.difficulty)}`}>{label(m.difficulty)}</span>
        {(m.topics || []).map((t) => (
          <span key={t} className="tag">
            {t}
          </span>
        ))}
        {solved && <span className="tag free">Solved</span>}
      </div>
      <p className="att-text">{m.question}</p>
      {m.imageUrl && <img src={m.imageUrl} alt="" style={{ maxWidth: "100%", borderRadius: 10, marginBottom: 12 }} />}
      {many && <p className="note" style={{ marginTop: 0 }}>More than one can be right.</p>}
      <div className="att-opts">
        {m.options.map((o) => (
          <button key={o.key} type="button" className={`att-opt${chosen.includes(o.key) ? " on" : ""}`} aria-pressed={chosen.includes(o.key)} onClick={() => pick(o.key)}>
            <i>{o.key}</i> {o.text}
          </button>
        ))}
      </div>
      <div className="row" style={{ marginTop: 14, alignItems: "center" }}>
        <button type="button" className="btn sm" disabled={!!a.busy || !chosen.length || !!result} onClick={() => a.run("answer", () => post(`/mcqs/${m.id}/answer`, { options: chosen }), setResult)}>
          {a.busy ? "Checking…" : "Check answer"}
        </button>
        {result && (
          <b role="status" className={`mcq-verdict ${result.correct ? "good" : "bad"}`}>
            {result.correct ? <CheckCircle2 className="h-5 w-5" /> : <XCircle className="h-5 w-5" />} {result.correct ? "Correct" : "Not right, try again"}
          </b>
        )}
      </div>
      <ErrorNote error={a.err} />
      {right && (
        <p className="note" style={{ marginBottom: 0, whiteSpace: "pre-wrap" }}>
          Answer: <b>{right.join(", ")}</b>
          {explanation && <> · {explanation}</>}
        </p>
      )}
    </article>
  );
}

/** MCQs the student added, with their review status. */
export function MyMcqs() {
  const list = useData("/mcqs/my-mcqs", { size: 50 });
  return (
    <section className="panel" style={{ marginTop: 16 }}>
      <h3 className="dash-h">MCQs you added</h3>
      <ListState state={list} items={itemsOf(list.data)} empty="You haven't added an MCQ yet" emptyText="Add one: it shows to everyone once an admin publishes it.">
        {(items) => (
          <ul className="mini">
            {items.map((m) => (
              <li key={m.id} className="mini-row">
                <span>
                  <b>{m.question}</b>
                  <small>
                    <span className={`tag ${diffClass(m.difficulty)}`}>{label(m.difficulty)}</span> Answer: {m.correctOptions.join(", ")}
                    {m.reviewNote && ` · Reviewer: “${m.reviewNote}”`}
                  </small>
                </span>
                {m.status === "PENDING_REVIEW" ? <span className="tag med">In review</span> : <Status value={m.status} />}
              </li>
            ))}
          </ul>
        )}
      </ListState>
    </section>
  );
}
