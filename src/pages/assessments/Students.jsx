import { useEffect, useState } from "react";
import { Award, Download, Search } from "lucide-react";
import { Empty, ErrorNote, Loading } from "../../components/DataState";
import { TYPES, apost, fmtSeconds, num, useAssess } from "../../lib/assessments";
import { fmtWhen, itemsOf } from "../../lib/data";
import { Modal } from "./parts";

// Who enrolled, who submitted, and scoring. Marks exist only after the admin scored, which is
// possible once the assessment has ended.

const REASONS = { FINISHED: "Finished", TIME_UP: "Time up", LEFT_TEST: "Left the test" };
const waiting = (s) => s.scoring === "QUEUED" || s.scoring === "RUNNING";

/** A spreadsheet opens this; a leading = or + would run as a formula there. */
function download(title, rows) {
  const cell = (v) => {
    const s = String(v ?? "");
    return `"${(/^[=+\-@\t\r]/.test(s) ? "'" + s : s).replace(/"/g, '""')}"`;
  };
  const head = ["Rank", "Name", "Email", "Phone", "College", "Status", "Score", "Percentage", "Seconds", "Exits", "Submitted at"];
  const lines = rows.map((s) => [s.rank, s.name, s.email, s.phone, s.college, s.status, s.score, s.percentage, s.secondsTaken, s.exits, s.submittedAt]);
  const url = URL.createObjectURL(new Blob(["\ufeff" + [head, ...lines].map((l) => l.map(cell).join(",")).join("\r\n")], { type: "text/csv" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = `${title.replace(/[^\w-]+/g, "-").toLowerCase()}-students.csv`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function ScoreCell({ s }) {
  if (s.scoring === "SCORED")
    return (
      <>
        <b>{num(s.score)}</b> <small>{num(s.percentage)}%</small>
      </>
    );
  if (s.scoring === "FAILED") return <span className="tag adv">Failed</span>;
  if (waiting(s)) return <span className="tag med">{s.scoring === "RUNNING" ? "Scoring…" : "In queue"}</span>;
  return "—";
}

export default function Students({ view }) {
  const { assessment: a, scoringOpen, phase } = view;
  const list = useAssess(`/admin/assessments/${a.id}/students`);
  const [tab, setTab] = useState(phase === "ENDED" ? "submitted" : "enrolled");
  const [q, setQ] = useState("");
  const [busy, setBusy] = useState("");
  const [err, setErr] = useState(null);
  const [shown, setShown] = useState(null);
  const all = itemsOf(list.data);
  const submitted = all.filter((s) => s.status === "SUBMITTED");
  const queued = submitted.filter(waiting).length;
  const open = submitted.filter((s) => s.scoring === "NONE" || s.scoring === "FAILED").length;

  // New students arrive and marks come in while the page is open.
  const { reload } = list;
  useEffect(() => {
    const t = setInterval(reload, queued ? 3000 : 30_000);
    return () => clearInterval(t);
  }, [queued, reload]);

  async function score(id) {
    setBusy(id || "all");
    setErr(null);
    try {
      await apost(`/admin/assessments/${a.id}/${id ? `students/${id}/` : ""}score`);
      reload();
    } catch (e) {
      setErr(e);
    }
    setBusy("");
  }

  if (list.error && !list.data) return <ErrorNote error={list.error} onRetry={reload} />;
  if (!list.data) return <Loading />;
  const text = q.trim().toLowerCase();
  const rows = (tab === "submitted" ? submitted : all)
    .filter((s) => !text || [s.name, s.email, s.college, s.phone].some((x) => x?.toLowerCase().includes(text)))
    .sort((x, y) => (x.rank || 1e9) - (y.rank || 1e9));

  return (
    <section>
      <div className="as-sub">
        <div className="seg" style={{ margin: 0 }}>
          {[["enrolled", `Enrolled (${all.length})`], ["submitted", `Submitted (${submitted.length})`]].map(([id, t]) => (
            <button key={id} type="button" className={tab === id ? "on" : ""} aria-pressed={tab === id} onClick={() => setTab(id)}>
              {t}
            </button>
          ))}
        </div>
        <label className="as-search">
          <Search className="h-4 w-4" />
          <input type="search" placeholder="Search students" aria-label="Search students" value={q} onChange={(e) => setQ(e.target.value)} />
        </label>
        <button type="button" className="btn ghost sm" disabled={!all.length} onClick={() => download(a.title, all)}>
          <Download className="h-4 w-4" /> Export
        </button>
        <button type="button" className="btn sm" disabled={!scoringOpen || !open || !!busy} onClick={() => score("")}>
          <Award className="h-4 w-4" /> {busy === "all" ? "Starting…" : "Score all"}
        </button>
      </div>
      <ErrorNote error={err} />
      {!scoringOpen && <p className="note">Scoring opens when the assessment has ended: {fmtWhen(a.endsAt)}. Until then nobody sees marks or answers.</p>}
      {queued > 0 && (
        <p className="note" role="status">
          Scoring {queued} of {submitted.length} submissions. The marks appear here by themselves.
        </p>
      )}
      {!rows.length ? (
        <Empty title={text ? "No student found" : tab === "submitted" ? "Nobody has submitted yet" : "Nobody has enrolled yet"}>{!text && tab === "enrolled" && "Share the link so students can enroll."}</Empty>
      ) : (
        <div className="as-scroll">
          <table className="as-table">
            <thead>
              <tr>
                <th>Student</th>
                <th>College</th>
                <th>Status</th>
                <th className="n">Time taken</th>
                <th className="n">Exits</th>
                <th className="n">Score</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {rows.map((s) => (
                <tr key={s.entryId}>
                  <td>
                    <b>{s.name}</b>
                    <small>
                      {s.email}
                      {s.phone && ` · ${s.phone}`}
                    </small>
                  </td>
                  <td>{s.college || "—"}</td>
                  <td>
                    <span className={`tag ${s.status === "SUBMITTED" ? "free" : s.status === "IN_PROGRESS" ? "med" : ""}`}>{{ SUBMITTED: "Submitted", IN_PROGRESS: "Taking the test", ENROLLED: phase === "ENDED" ? "Did not start" : "Enrolled" }[s.status]}</span>
                    <small>{s.status === "SUBMITTED" ? `${REASONS[s.submitReason] || ""}, ${fmtWhen(s.submittedAt)}` : fmtWhen(s.startedAt || s.enrolledAt)}</small>
                  </td>
                  <td className="n">{fmtSeconds(s.secondsTaken)}</td>
                  <td className="n">{s.startedAt ? s.exits : "—"}</td>
                  <td className="n">
                    <ScoreCell s={s} />
                  </td>
                  <td className="act">
                    {scoringOpen && s.status === "SUBMITTED" && (
                      <>
                        <button type="button" className="btn ghost sm" onClick={() => setShown(s)}>
                          Answers
                        </button>
                        <button type="button" className="btn ghost sm" aria-label={`Score ${s.name}`} disabled={!!busy || waiting(s)} onClick={() => score(s.entryId)}>
                          {s.scoring === "SCORED" ? "Score again" : "Score"}
                        </button>
                      </>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {shown && <Answers a={a} s={shown} onClose={() => setShown(null)} />}
    </section>
  );
}

function Answers({ a, s, onClose }) {
  const d = useAssess(`/admin/assessments/${a.id}/students/${s.entryId}`);
  return (
    <Modal title={s.name} onClose={onClose} wide={860}>
      <p className="note" style={{ marginTop: 0 }}>
        {s.email} · {fmtSeconds(s.secondsTaken)} · {REASONS[s.submitReason]}
        {d.data?.student.scoring === "SCORED" && ` · ${num(d.data.student.score)} of ${num(d.data.totalMarks)} marks`}
      </p>
      <ErrorNote error={d.error} onRetry={d.reload} />
      {!d.data && !d.error && <Loading />}
      {d.data?.questions.map(({ question: q, number, answer, secondsSpent, result }) => (
        <section key={q.id} className="ans">
          <header>
            <b>
              {number}. {q.title}
            </b>
            <small>
              {TYPES[q.type]} · {fmtSeconds(secondsSpent || 0)}
            </small>
            <span className={`tag ${!result ? "draft" : result.marks >= result.maxMarks ? "free" : result.marks > 0 ? "med" : "adv"}`}>
              {result ? `${num(result.marks)} of ${num(result.maxMarks)}` : `${num(q.marks)} marks, not scored`}
            </span>
          </header>
          {q.type === "CODING" ? (
            answer?.code ? (
              <>
                {result?.totalTests !== undefined && result?.totalTests !== null && (
                  <p className="note">
                    {result.passedTests} of {result.totalTests} test cases passed, {answer.language}
                  </p>
                )}
                <pre className="out">{answer.code}</pre>
              </>
            ) : (
              <p className="note">Not answered</p>
            )
          ) : (
            <ul className="qv-opts">
              {q.options.map((o) => {
                const right = q.correctOptions.includes(o.key);
                const chosen = answer?.options?.includes(o.key);
                return (
                  <li key={o.key} className={right ? "right" : chosen ? "wrong" : ""}>
                    <i>{o.key}</i> <span>{o.text}</span> <small>{[chosen && "Chosen", right && "Correct"].filter(Boolean).join(", ")}</small>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      ))}
    </Modal>
  );
}
