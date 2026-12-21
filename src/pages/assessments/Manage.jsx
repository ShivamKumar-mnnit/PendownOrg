import { lazy, Suspense, useEffect, useState } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { ArrowDown, ArrowUp, BarChart3, CalendarDays, ChevronDown, Clock, FileText, FlaskConical, Hourglass, Pencil, Plus, Send, Share2, Timer, Trash2, Users } from "lucide-react";
import { Page } from "../../components/ui";
import { Empty, ErrorNote, Loading } from "../../components/DataState";
import { TYPES, adel, apost, aput, enterFullScreen, fmtMinutes, ms, num, plural, useAssess, useServerNow } from "../../lib/assessments";
import { fmtWhen } from "../../lib/data";
import { usePageSEO } from "../../lib/seo";
import InfoForm from "./InfoForm";
import { CopyLink, Crumbs, Modal, PhaseTag, RatedTag } from "./parts";
import { isSuperAdmin, useAccount } from "../../lib/account";
import QuestionForm from "./QuestionForm";
import Students from "./Students";

// The panel of one assessment: settings and questions, the students, and the analytics.

const Analytics = lazy(() => import("./Analytics"));
const TABS = [
  ["test", "Test", FileText],
  ["students", "Students", Users],
  ["analytics", "Analytics", BarChart3],
];

export default function Manage() {
  const { id } = useParams();
  const [params, setParams] = useSearchParams();
  const navigate = useNavigate();
  const loaded = useAssess(`/admin/assessments/${encodeURIComponent(id)}`);
  const [view, setView] = useState(null);
  useEffect(() => setView(loaded.data), [loaded.data]);
  const [modal, setModal] = useState("");
  const [busy, setBusy] = useState("");
  const [err, setErr] = useState(null);
  const a = view?.assessment;
  const now = useServerNow(view?.serverTime);
  usePageSEO({ title: a?.title || "Assessment", description: "Manage an assessment.", path: `/assessments/${id}/manage`, noindex: true });

  // Started, ended, or open for scoring while the page was open: ask the server again.
  const { reload } = loaded;
  const next = a && a.status === "PUBLISHED" ? [ms(a.startsAt), ms(a.endsAt), ms(a.endsAt) + 16_000].find((t) => t > ms(view.serverTime)) : null;
  const passed = !!next && now > next + 500;
  useEffect(() => {
    if (passed) reload();
  }, [passed, reload]);

  if (loaded.error)
    return (
      <Page narrow={620}>
        <ErrorNote error={loaded.error} onRetry={reload} />
        <Link className="linkish" to="/assessments">
          All assessments
        </Link>
      </Page>
    );
  if (!view)
    return (
      <Page narrow={620}>
        <Loading />
      </Page>
    );

  const tab = TABS.some(([t]) => t === params.get("tab")) ? params.get("tab") : "test";
  const published = a.status === "PUBLISHED";
  const setRated = (rated) =>
    (rated || confirm("Make it unrated? Its scores stop counting for the students' contest rating.")) &&
    run("rated", async () => setView(await aput(`/admin/assessments/${a.id}/rated`, { rated })));
  const url = `${location.origin}/assessments/${a.id}`;

  async function run(name, fn) {
    setBusy(name);
    setErr(null);
    try {
      await fn();
    } catch (e) {
      setErr(e);
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
    setBusy("");
  }
  const simulate = () => {
    enterFullScreen();
    run("simulate", async () => {
      await apost(`/admin/assessments/${a.id}/simulation`);
      navigate(`/assessments/${a.id}/take?simulation=1`);
    });
  };
  const publish = () =>
    run("publish", async () => {
      setView(await apost(`/admin/assessments/${a.id}/publish`));
      setModal("share");
    });
  const unpublish = () => confirm("Unpublish? Students can't see it any more.") && run("publish", async () => setView(await apost(`/admin/assessments/${a.id}/unpublish`)));
  const remove = () =>
    confirm(`Delete “${a.title}” with all its questions? This can't be undone.`) &&
    run("delete", async () => {
      await adel(`/admin/assessments/${a.id}`);
      navigate("/assessments/dashboard", { replace: true });
    });

  return (
    <Page>
      <Crumbs items={[["Assessments", "/assessments"], ["Dashboard", "/assessments/dashboard"], [a.title]]} />
      <header className="as-head">
        <div>
          <div className="as-tags">
            <PhaseTag phase={view.phase} />
            {a.rated && <RatedTag />}
          </div>
          <h1 style={{ marginTop: 8 }}>{a.title}</h1>
        </div>
        <div className="as-head-act">
          <button type="button" className="btn ghost" disabled={!!busy || !view.questions.length} onClick={simulate}>
            <FlaskConical className="h-4 w-4" /> {busy === "simulate" ? "Opening…" : "Simulate"}
          </button>
          {!published ? (
            <button type="button" className="btn as-go" disabled={!!busy || !view.questions.length} onClick={publish}>
              <Send className="h-4 w-4" /> {busy === "publish" ? "Publishing…" : "Publish"}
            </button>
          ) : (
            <button type="button" className="btn" onClick={() => setModal("share")}>
              <Share2 className="h-4 w-4" /> Share
            </button>
          )}
        </div>
      </header>
      <ErrorNote error={err} />
      <div className="seg" role="tablist" aria-label="Parts of the assessment">
        {TABS.map(([t, text, Icon]) => (
          <button key={t} type="button" role="tab" aria-selected={tab === t} className={tab === t ? "on" : ""} onClick={() => setParams(t === "test" ? {} : { tab: t }, { replace: true })}>
            <Icon className="h-4 w-4" /> {text}
          </button>
        ))}
      </div>

      {tab === "test" && (
        <>
          <section className="panel mng-info">
            <div className="mng-info-main">
              <h2 className="as-h2">Description</h2>
              <p className="as-text">{a.description || "No description."}</p>
              {a.instructions && (
                <>
                  <h2 className="as-h2" style={{ marginTop: 16 }}>Instructions</h2>
                  <p className="as-text">{a.instructions}</p>
                </>
              )}
            </div>
            <div className="mng-score">
              <b>{num(a.totalMarks)}</b>
              <span>total score</span>
              <small>{plural(view.questions.length, "question")}</small>
            </div>
            <dl className="mng-facts">
              {[
                [CalendarDays, "Starts", fmtWhen(a.startsAt)],
                [Hourglass, "Start window", `${fmtMinutes(a.startWindowMinutes)}, until ${fmtWhen(a.startWindowEndsAt)}`],
                [Clock, "Duration", fmtMinutes(a.durationMinutes)],
                [Timer, "Enrollment ends", fmtWhen(a.enrollEndsAt)],
                [CalendarDays, "Ends, scoring opens", fmtWhen(a.endsAt)],
              ].map(([Icon, k, v]) => (
                <div key={k}>
                  <dt>
                    <Icon className="h-4 w-4" /> {k}
                  </dt>
                  <dd>{v}</dd>
                </div>
              ))}
            </dl>
            <RatedSwitch rated={a.rated} busy={busy === "rated"} disabled={!!busy} onChange={setRated} />
            <div className="mng-act">
              {view.editable && (
                <button type="button" className="btn ghost sm" onClick={() => setModal("info")}>
                  <Pencil className="h-4 w-4" /> Edit details
                </button>
              )}
              {published && view.phase === "UPCOMING" && (
                <button type="button" className="btn ghost sm" disabled={!!busy} onClick={unpublish}>
                  Unpublish
                </button>
              )}
              <button type="button" className="btn ghost sm" disabled={!!busy} onClick={remove}>
                <Trash2 className="h-4 w-4" /> Delete
              </button>
            </div>
          </section>
          <Questions view={view} setView={setView} reload={reload} onError={setErr} />
        </>
      )}
      {tab === "students" && <Students key={view.phase} view={view} />}
      {tab === "analytics" && (
        <Suspense fallback={<Loading />}>
          <Analytics view={view} />
        </Suspense>
      )}

      {modal === "share" && (
        <Modal title="Share this assessment" onClose={() => setModal("")} wide={520}>
          <p className="note" style={{ marginTop: 0 }}>
            Students open this link, sign in and enroll until {fmtWhen(a.enrollEndsAt)}.
          </p>
          <CopyLink url={url} />
          <p style={{ margin: "14px 0 0" }}>
            <a className="btn ghost sm" target="_blank" rel="noreferrer" href={`https://wa.me/?text=${encodeURIComponent(`${a.title}\n${fmtWhen(a.startsAt)}\nEnroll here: ${url}`)}`}>
              Share on WhatsApp
            </a>
          </p>
        </Modal>
      )}
      {modal === "info" && (
        <Modal title="Edit details" onClose={() => setModal("")} wide={560}>
          <InfoForm
            initial={a}
            submitText="Save"
            onCancel={() => setModal("")}
            onSaved={(v) => {
              setView(v);
              setModal("");
            }}
          />
        </Modal>
      )}
    </Page>
  );
}

function Questions({ view, setView, reload, onError }) {
  const { assessment: a, questions, editable } = view;
  const [open, setOpen] = useState("");
  const [editing, setEditing] = useState("");
  const [busy, setBusy] = useState(false);
  const path = `/admin/assessments/${a.id}`;

  async function run(fn) {
    setBusy(true);
    onError(null);
    try {
      await fn();
    } catch (e) {
      onError(e);
    }
    setBusy(false);
  }
  const keep = (list) => setView({ ...view, questions: list, assessment: { ...a, questionCount: list.length, totalMarks: list.reduce((s, q) => s + q.marks, 0) } });
  async function save(q, body) {
    const saved = await aput(`${path}/questions/${q.id}`, body);
    keep(questions.map((x) => (x.id === q.id ? saved : x)));
    setEditing("");
    setOpen(q.id);
  }
  const remove = (q) =>
    confirm(`Delete “${q.title}”?`) &&
    run(async () => {
      await adel(`${path}/questions/${q.id}`);
      keep(questions.filter((x) => x.id !== q.id));
    });
  const move = (i, by) =>
    run(async () => {
      const list = [...questions];
      list.splice(i + by, 0, ...list.splice(i, 1));
      keep(list);
      try {
        await aput(`${path}/question-order`, { questionIds: list.map((q) => q.id) });
      } catch (e) {
        reload();
        throw e;
      }
    });

  return (
    <section className="mng-qs">
      <div className="as-sub">
        <h2>Questions</h2>
        {editable && (
          <Link className="btn ghost sm" to={`/assessments/${a.id}/build`}>
            <Plus className="h-4 w-4" /> Add question
          </Link>
        )}
      </div>
      {!editable && <p className="note">The assessment has started, so the questions can't be changed any more.</p>}
      {!questions.length && <Empty title="No questions yet">Add at least one question to simulate and publish.</Empty>}
      <ol className="mng-list">
        {questions.map((q, i) => (
          <li key={q.id} className={open === q.id ? "open" : ""}>
            <div className="mng-row">
              <button type="button" className="mng-open" aria-expanded={open === q.id} onClick={() => { setOpen(open === q.id ? "" : q.id); setEditing(""); }}>
                <i>{i + 1}</i>
                <span>
                  <b>{q.title}</b>
                  <small>{TYPES[q.type]}</small>
                </span>
                <strong>{num(q.marks)}</strong>
                <ChevronDown className="h-4 w-4" />
              </button>
              {editable && (
                <div className="mng-tools">
                  <button type="button" className="ib" aria-label={`Move question ${i + 1} up`} disabled={busy || i === 0} onClick={() => move(i, -1)}>
                    <ArrowUp className="h-4 w-4" />
                  </button>
                  <button type="button" className="ib" aria-label={`Move question ${i + 1} down`} disabled={busy || i === questions.length - 1} onClick={() => move(i, 1)}>
                    <ArrowDown className="h-4 w-4" />
                  </button>
                  <button type="button" className="ib" aria-label={`Edit question ${i + 1}`} onClick={() => { setOpen(q.id); setEditing(q.id); }}>
                    <Pencil className="h-4 w-4" />
                  </button>
                  <button type="button" className="ib danger" aria-label={`Delete question ${i + 1}`} disabled={busy} onClick={() => remove(q)}>
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              )}
            </div>
            {open === q.id && (
              <div className="mng-body">
                {editing === q.id ? (
                  <QuestionForm initial={q} number={i + 1} buttons={[{ id: "save", text: "Save question" }]} onSave={(body) => save(q, body)}>
                    <button type="button" className="btn ghost" onClick={() => setEditing("")}>
                      Cancel
                    </button>
                  </QuestionForm>
                ) : (
                  <QuestionView q={q} />
                )}
              </div>
            )}
          </li>
        ))}
      </ol>
    </section>
  );
}

/** A question with its solution, for admins. */
export function QuestionView({ q }) {
  return (
    <div>
      <p className="as-text" style={{ color: "var(--color-fg)" }}>{q.text}</p>
      {q.imageUrl && <img src={q.imageUrl} alt="" className="run-img" />}
      {q.type !== "CODING" ? (
        <ul className="qv-opts">
          {q.options.map((o) => {
            const right = q.correctOptions?.includes(o.key);
            return (
              <li key={o.key} className={right ? "right" : ""}>
                <i>{o.key}</i> <span>{o.text}</span> {right && <small>Correct</small>}
              </li>
            );
          })}
        </ul>
      ) : (
        <>
          {[["Input format", q.inputFormat], ["Output format", q.outputFormat], ["Constraints", q.constraints]].map(
            ([k, v]) =>
              v && (
                <p key={k} className="as-text">
                  <b>{k}:</b> {v}
                </p>
              ),
          )}
          <div className="as-scroll">
            <table className="as-table io">
              <thead>
                <tr>
                  <th>Test</th>
                  <th>Input</th>
                  <th>Expected output</th>
                  <th className="n">Marks</th>
                </tr>
              </thead>
              <tbody>
                {(q.examples || []).map((x, i) => (
                  <tr key={`e${i}`}>
                    <td>Example {i + 1}</td>
                    <td><pre>{x.input}</pre></td>
                    <td><pre>{x.output}</pre></td>
                    <td className="n">—</td>
                  </tr>
                ))}
                {(q.testCases || []).map((x, i) => (
                  <tr key={i}>
                    <td>Hidden {i + 1}</td>
                    <td><pre>{x.input}</pre></td>
                    <td><pre>{x.expectedOutput}</pre></td>
                    <td className="n">{num(x.marks)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}

/** Rated contest: only a super administrator can change it; the others see whether it is rated. */
function RatedSwitch({ rated, busy, disabled, onChange }) {
  const { user } = useAccount();
  if (!isSuperAdmin(user))
    return <p className="note mng-rated">{rated ? "Rated contest: the scores add to the students' contest rating." : "Not rated. A super admin can make it a rated contest."}</p>;
  return (
    <label className="mng-rated mng-sw">
      <input type="checkbox" checked={!!rated} disabled={disabled} onChange={(e) => onChange(e.target.checked)} />
      <span aria-hidden="true" />
      <div>
        <b>{busy ? "Saving…" : "Rated contest"}</b>
        <small>Scores add to each student's contest rating once the assessment has ended and been scored.</small>
      </div>
    </label>
  );
}
