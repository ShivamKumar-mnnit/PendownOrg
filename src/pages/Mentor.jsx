import { useState } from "react";
import { Briefcase, FileText, FolderGit2, MessageCircleQuestion, Video } from "lucide-react";
import { Page } from "../components/ui";
import { ErrorNote, ListState, Pager, Status } from "../components/DataState";
import RequireAuth from "../components/RequireAuth";
import { useMentor } from "../lib/account";
import { fmtWhen, itemsOf, label, post, useData } from "../lib/data";
import { usePageSEO } from "../lib/seo";

// Mentor area: for accounts for which GET /mentor/me answers 200. Work without a mentor
// belongs to the first mentor who answers; admins can also assign it.

const TABS = [
  ["doubts", "Doubts", MessageCircleQuestion],
  ["projects", "Project reviews", FolderGit2],
  ["interviews", "Interviews", Video],
  ["sessions", "One-to-one sessions", Briefcase],
  ["career", "Career reviews", FileText],
];

export default function Mentor() {
  usePageSEO({ title: "Mentor area", description: "Anobyt mentor area.", path: "/mentor", noindex: true });
  return (
    <RequireAuth mentor>
      <MentorHome />
    </RequireAuth>
  );
}

function MentorHome() {
  const me = useMentor();
  const [tab, setTab] = useState("doubts");
  return (
    <Page narrow={1100}>
      <div className="admin-top">
        <div>
          <span className="eyebrow">Mentor area</span>
          <h1 style={{ fontSize: 32, marginTop: 8 }}>Hi{me?.name ? `, ${me.name.split(" ")[0]}` : ""}</h1>
          {me?.headline && <p className="note" style={{ marginTop: 4 }}>{me.headline}</p>}
        </div>
      </div>
      <div className="seg tabs acc-tabs" role="tablist">
        {TABS.map(([id, text, Icon]) => (
          <button key={id} type="button" role="tab" aria-selected={tab === id} className={tab === id ? "on" : ""} onClick={() => setTab(id)}>
            <Icon className="h-4 w-4" /> {text}
          </button>
        ))}
      </div>
      {tab === "doubts" && <Doubts />}
      {tab === "projects" && <Projects />}
      {tab === "interviews" && <Interviews />}
      {tab === "sessions" && <Sessions />}
      {tab === "career" && <Career />}
    </Page>
  );
}

/** A list with an action form that opens per row. */
function WorkList({ path, empty, row, form }) {
  const [page, setPage] = useState(0);
  const list = useData(path, { page, size: 20 });
  const [open, setOpen] = useState(null);
  return (
    <section className="panel">
      <ListState state={list} items={itemsOf(list.data)} empty={empty}>
        {(items) => (
          <ul className="mini">
            {items.map((x) => (
              <li key={x.id}>
                <div className="mini-row">
                  <span>{row(x)}</span>
                  {form(x) && (
                    <button type="button" className="btn ghost sm" onClick={() => setOpen(open === x.id ? null : x.id)}>
                      {open === x.id ? "Close" : "Open"}
                    </button>
                  )}
                </div>
                {open === x.id && form(x)?.({ done: () => (setOpen(null), list.reload()) })}
              </li>
            ))}
          </ul>
        )}
      </ListState>
      <Pager data={list.data} page={page} setPage={setPage} />
    </section>
  );
}

/** Small form helper: runs `send`, shows errors, calls done(). */
function useSend(done) {
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState(null);
  const run = async (fn) => {
    setBusy(true);
    setErr(null);
    try {
      await fn();
      done();
    } catch (e) {
      setErr(e);
    }
    setBusy(false);
  };
  return { busy, err, run };
}

function Doubts() {
  return (
    <WorkList
      path="/mentor/doubts"
      empty="No open doubts"
      row={(d) => (
        <>
          <b>{d.title}</b>
          <small>
            {d.studentName} · {[d.subject, d.topic].filter(Boolean).join(" / ")} · {label(d.priority)} priority · <Status value={d.status} />
          </small>
        </>
      )}
      form={(d) => ({ done }) => <DoubtReply d={d} done={done} />}
    />
  );
}

function DoubtReply({ d, done }) {
  const [text, setText] = useState("");
  const s = useSend(done);
  return (
    <div className="work-form">
      {d.description && <p style={{ whiteSpace: "pre-wrap" }}>{d.description}</p>}
      {(d.replies || []).map((r, i) => (
        <p key={i} className={`reply-line${r.fromMentor ? " me" : ""}`}>
          <b>{r.authorName}:</b> {r.text} <small>{fmtWhen(r.at)}</small>
        </p>
      ))}
      <textarea className="inp" rows={3} value={text} onChange={(e) => setText(e.target.value)} placeholder="Your answer" />
      <ErrorNote error={s.err} />
      <button type="button" className="btn sm" disabled={s.busy || !text.trim()} onClick={() => s.run(() => post(`/mentor/doubts/${d.id}/replies`, { text: text.trim() }))}>
        {s.busy ? "Sending…" : "Send answer"}
      </button>
    </div>
  );
}

function Projects() {
  return (
    <WorkList
      path="/mentor/projects"
      empty="No project submissions"
      row={(p) => (
        <>
          <b>{p.projectTitle}</b>
          <small>
            {p.studentName} · milestones done: {(p.completedMilestones || []).join(", ") || "none"} · <Status value={p.status} />
          </small>
        </>
      )}
      form={(p) => (p.status === "SUBMITTED" ? ({ done }) => <ProjectReview p={p} done={done} /> : null)}
    />
  );
}

function ProjectReview({ p, done }) {
  const sub = useData(`/mentor/projects/${p.id}`);
  const [f, setF] = useState({ decision: "APPROVED", rating: 4, feedback: "", improvements: "" });
  const s = useSend(done);
  const subs = sub.data?.submissions || [];
  const latest = subs[subs.length - 1];
  return (
    <div className="work-form">
      {latest && (
        <p className="note">
          {latest.repositoryUrl && (
            <a className="linkish" href={latest.repositoryUrl} target="_blank" rel="noopener noreferrer">
              Repository
            </a>
          )}
          {latest.deployedUrl && (
            <>
              {" · "}
              <a className="linkish" href={latest.deployedUrl} target="_blank" rel="noopener noreferrer">
                Live link
              </a>
            </>
          )}
          {latest.notes && ` · “${latest.notes}”`}
        </p>
      )}
      <div className="two">
        <label className="lbl">
          Decision
          <select className="inp" value={f.decision} onChange={(e) => setF({ ...f, decision: e.target.value })}>
            <option value="APPROVED">Approve</option>
            <option value="CHANGES_REQUESTED">Ask for changes</option>
          </select>
        </label>
        <label className="lbl">
          Rating (1 to 5)
          <input className="inp" type="number" min="1" max="5" value={f.rating} onChange={(e) => setF({ ...f, rating: e.target.value })} />
        </label>
      </div>
      <label className="lbl">
        Feedback
        <textarea className="inp" rows={3} value={f.feedback} onChange={(e) => setF({ ...f, feedback: e.target.value })} />
      </label>
      <label className="lbl">
        Improvements <small>(one per line)</small>
        <textarea className="inp" rows={2} value={f.improvements} onChange={(e) => setF({ ...f, improvements: e.target.value })} />
      </label>
      <ErrorNote error={s.err} />
      <button
        type="button"
        className="btn sm"
        disabled={s.busy || !f.feedback.trim()}
        onClick={() =>
          s.run(() =>
            post(`/mentor/projects/${p.id}/review`, {
              decision: f.decision,
              rating: Number(f.rating),
              feedback: f.feedback.trim(),
              improvements: f.improvements
                .split("\n")
                .map((x) => x.trim())
                .filter(Boolean),
            }),
          )
        }
      >
        {s.busy ? "Saving…" : "Save review"}
      </button>
    </div>
  );
}

function Interviews() {
  return (
    <WorkList
      path="/mentor/interviews"
      empty="No interviews"
      row={(x) => (
        <>
          <b>{x.title}</b>
          <small>
            {x.studentName || "Not booked yet"} · {fmtWhen(x.startsAt)} · {x.durationMinutes} min · {label(x.type)} · <Status value={x.status} />
            {x.meetingUrl && (
              <>
                {" · "}
                <a className="linkish" href={x.meetingUrl} target="_blank" rel="noopener noreferrer">
                  Join
                </a>
              </>
            )}
          </small>
          {x.studentNote && <small>Student: “{x.studentNote}”</small>}
        </>
      )}
      form={(x) => (x.status === "BOOKED" ? ({ done }) => <InterviewFeedback x={x} done={done} /> : null)}
    />
  );
}

const CRITERIA = ["Problem solving", "Coding", "Communication"];

function InterviewFeedback({ x, done }) {
  const [crit, setCrit] = useState(CRITERIA.map((name) => ({ name, score: 3, comment: "" })));
  const [f, setF] = useState({ overallRating: 3, strengths: "", improvements: "", summary: "" });
  const s = useSend(done);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  return (
    <div className="work-form">
      {crit.map((c, i) => (
        <div key={i} className="crit">
          <input className="inp" value={c.name} onChange={(e) => setCrit(crit.map((y, j) => (j === i ? { ...y, name: e.target.value } : y)))} aria-label="Criterion" />
          <input className="inp" type="number" min="1" max="5" value={c.score} onChange={(e) => setCrit(crit.map((y, j) => (j === i ? { ...y, score: e.target.value } : y)))} aria-label="Score 1 to 5" />
          <input className="inp" value={c.comment} onChange={(e) => setCrit(crit.map((y, j) => (j === i ? { ...y, comment: e.target.value } : y)))} placeholder="Comment" aria-label="Comment" />
        </div>
      ))}
      <button type="button" className="linkish" onClick={() => setCrit([...crit, { name: "", score: 3, comment: "" }])}>
        + Add a criterion
      </button>
      <div className="two">
        <label className="lbl">
          Overall (1 to 5)
          <input className="inp" type="number" min="1" max="5" value={f.overallRating} onChange={set("overallRating")} />
        </label>
        <label className="lbl">
          Strengths
          <input className="inp" value={f.strengths} onChange={set("strengths")} />
        </label>
        <label className="lbl">
          Improvements
          <input className="inp" value={f.improvements} onChange={set("improvements")} />
        </label>
        <label className="lbl">
          Summary
          <input className="inp" value={f.summary} onChange={set("summary")} />
        </label>
      </div>
      <ErrorNote error={s.err} />
      <button
        type="button"
        className="btn sm"
        disabled={s.busy}
        onClick={() =>
          s.run(() =>
            post(`/mentor/interviews/${x.id}/feedback`, {
              overallRating: Number(f.overallRating),
              criteria: crit.filter((c) => c.name.trim()).map((c) => ({ name: c.name.trim(), score: Number(c.score), comment: c.comment.trim() || undefined })),
              strengths: f.strengths.trim(),
              improvements: f.improvements.trim(),
              summary: f.summary.trim(),
            }),
          )
        }
      >
        {s.busy ? "Saving…" : "Send feedback"}
      </button>
    </div>
  );
}

function Sessions() {
  return (
    <WorkList
      path="/mentor/support-sessions"
      empty="No one-to-one sessions"
      row={(x) => (
        <>
          <b>{x.title}</b>
          <small>
            {x.studentName || "Not booked yet"} · {fmtWhen(x.startsAt)} · {x.durationMinutes} min · {label(x.type)} · <Status value={x.status} />
            {x.meetingUrl && (
              <>
                {" · "}
                <a className="linkish" href={x.meetingUrl} target="_blank" rel="noopener noreferrer">
                  Join
                </a>
              </>
            )}
          </small>
          {x.mentorNotes && <small>Notes: {x.mentorNotes}</small>}
        </>
      )}
      form={(x) => (x.status === "BOOKED" ? ({ done }) => <CompleteSession x={x} done={done} /> : null)}
    />
  );
}

function CompleteSession({ x, done }) {
  const [notes, setNotes] = useState("");
  const s = useSend(done);
  return (
    <div className="work-form">
      <label className="lbl">
        Session notes for the student
        <textarea className="inp" rows={3} value={notes} onChange={(e) => setNotes(e.target.value)} />
      </label>
      <ErrorNote error={s.err} />
      <button type="button" className="btn sm" disabled={s.busy} onClick={() => s.run(() => post(`/mentor/support-sessions/${x.id}/complete`, { notes: notes.trim() }))}>
        {s.busy ? "Saving…" : "Mark as completed"}
      </button>
    </div>
  );
}

function Career() {
  return (
    <WorkList
      path="/mentor/career-reviews"
      empty="No career reviews"
      row={(r) => (
        <>
          <b>
            {label(r.type)} · {r.studentName}
          </b>
          <small>
            {r.url && (
              <a className="linkish" href={r.url} target="_blank" rel="noopener noreferrer">
                Open
              </a>
            )}{" "}
            · <Status value={r.status} />
            {r.score !== undefined && ` · score ${r.score}`}
          </small>
        </>
      )}
      form={(r) => (r.status === "REQUESTED" ? ({ done }) => <CareerFeedback r={r} done={done} /> : null)}
    />
  );
}

function CareerFeedback({ r, done }) {
  const [score, setScore] = useState(70);
  const [feedback, setFeedback] = useState("");
  const s = useSend(done);
  return (
    <div className="work-form">
      <label className="lbl">
        Score (0 to 100)
        <input className="inp" type="number" min="0" max="100" value={score} onChange={(e) => setScore(e.target.value)} style={{ maxWidth: 160 }} />
      </label>
      <label className="lbl">
        Feedback
        <textarea className="inp" rows={3} value={feedback} onChange={(e) => setFeedback(e.target.value)} />
      </label>
      <ErrorNote error={s.err} />
      <button type="button" className="btn sm" disabled={s.busy || !feedback.trim()} onClick={() => s.run(() => post(`/mentor/career-reviews/${r.id}/feedback`, { score: Number(score), feedback: feedback.trim() }))}>
        {s.busy ? "Saving…" : "Send feedback"}
      </button>
    </div>
  );
}
