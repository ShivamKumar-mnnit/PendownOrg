import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { CalendarDays, Camera, Clock, Hourglass, ListChecks, Maximize, Settings2, ShieldCheck, Timer, Trophy } from "lucide-react";
import { Page } from "../../components/ui";
import { ErrorNote, Loading } from "../../components/DataState";
import { isAdminRole, useAccount } from "../../lib/account";
import { aget, entryApi, fmtMinutes, fmtTime, ms, num, nextStep, plural, useAssess, useServerNow } from "../../lib/assessments";
import { fmtWhen } from "../../lib/data";
import { usePageSEO } from "../../lib/seo";
import { Crumbs, EntryAction, PhaseTag } from "./parts";

// One assessment for students. This is the page the admin shares.

export default function Detail() {
  const { id } = useParams();
  const { user, loaded } = useAccount();
  const admin = isAdminRole(user);
  const [entry, setEntry] = useState(undefined); // undefined: not known yet, null: not enrolled
  const [err, setErr] = useState(null);
  const [manage, setManage] = useState(false);
  const view = useAssess(`/assessments/${encodeURIComponent(id)}`);
  const a = view.data;
  const now = useServerNow(entry?.serverTime);
  usePageSEO({ title: a?.title || "Assessment", description: a?.description?.slice(0, 150) || "An assessment on Anobyt.", path: `/assessments/${id}`, noindex: true });

  useEffect(() => {
    if (!loaded) return;
    if (!user) return setEntry(null);
    let on = true;
    entryApi(id)
      .state()
      .then(
        (e) => on && setEntry(e),
        (e) => {
          if (!on) return;
          setEntry(null);
          if (e.code !== "NOT_ENROLLED" && e.status !== 404) setErr(e);
        },
      );
    return () => {
      on = false;
    };
  }, [id, user, loaded]);
  // An admin sees the link to the panel only for assessments they manage.
  useEffect(() => {
    if (!admin) return;
    let on = true;
    aget(`/admin/assessments/${encodeURIComponent(id)}`).then(
      () => on && setManage(true),
      () => {},
    );
    return () => {
      on = false;
    };
  }, [id, admin]);

  if (view.error)
    return (
      <Page narrow={620}>
        {view.error.status === 404 ? (
          <div className="empty">
            <b>This assessment is not available</b>
            <span>The link may be wrong, or the assessment has not been published.</span>
            <p>
              <Link className="btn ghost" to="/assessments">
                All assessments
              </Link>
            </p>
          </div>
        ) : (
          <ErrorNote error={view.error} onRetry={view.reload} />
        )}
      </Page>
    );
  if (!a || entry === undefined)
    return (
      <Page narrow={620}>
        <Loading />
      </Page>
    );

  const phase = now < ms(a.startsAt) ? "UPCOMING" : now < ms(a.endsAt) ? "ONGOING" : "ENDED";
  const step = nextStep(a, entry, now);
  const facts = [
    [CalendarDays, "Test opens", fmtWhen(a.startsAt)],
    [Hourglass, "Press Start before", fmtWhen(a.startWindowEndsAt)],
    [Clock, "Duration", fmtMinutes(a.durationMinutes)],
    [Timer, "Enroll before", fmtWhen(a.enrollEndsAt)],
    [ListChecks, "Questions", a.questionCount],
    [Trophy, "Total marks", num(a.totalMarks)],
  ];

  return (
    <Page narrow={1000}>
      <Crumbs items={[["Assessments", "/assessments"], [a.title]]} />
      <header className="as-hero">
        <div className="as-hero-main">
          <PhaseTag phase={phase} />
          <h1>{a.title}</h1>
          <p>
            {fmtWhen(a.startsAt)} · {fmtMinutes(a.durationMinutes)} · {plural(a.questionCount, "question")} · {plural(num(a.totalMarks), "mark")}
          </p>
        </div>
        <div className="as-hero-act">
          <EntryAction big a={a} entry={entry} now={now} onChange={setEntry} onError={setErr} />
          {manage && (
            <Link className="btn ghost sm" to={`/assessments/${id}/manage`}>
              <Settings2 className="h-4 w-4" /> Manage
            </Link>
          )}
        </div>
      </header>
      <ErrorNote error={err} />
      {step.kind === "enrolled" && <p className="note ok">You are enrolled. The Start button appears here at {fmtTime(a.startsAt)}. Keep this page open or come back then.</p>}
      {step.kind === "submitted" && (
        <p className="note ok">
          Your test is submitted. {entry && !entry.feedbackGiven && <Link to={`/assessments/${id}/take`}>Rate this assessment</Link>}
        </p>
      )}
      {step.kind === "missed" && <p className="note bad">The time to start this test is over.</p>}

      <div className="as-detail">
        <div>
          <section className="panel">
            <h2 className="as-h2">About this assessment</h2>
            <p className="as-text">{a.description || "No description."}</p>
            {a.instructions && (
              <>
                <h2 className="as-h2" style={{ marginTop: 22 }}>Instructions</h2>
                <p className="as-text">{a.instructions}</p>
              </>
            )}
          </section>
          <section className="panel">
            <h2 className="as-h2">Before you start</h2>
            <ul className="as-rules">
              <li>
                <Camera className="h-4 w-4" /> You need a working camera and microphone. Both stay on during the test.
              </li>
              <li>
                <Maximize className="h-4 w-4" /> The test runs in full screen. Leaving it more than 5 times submits your test.
              </li>
              <li>
                <Timer className="h-4 w-4" /> Finish in one go. Your time runs from the moment you start, and the test is submitted when it is over.
              </li>
              <li>
                <ShieldCheck className="h-4 w-4" /> Your answers are saved while you work.
              </li>
            </ul>
          </section>
        </div>
        <aside className="panel as-facts">
          <h2 className="as-h2">Details</h2>
          <dl>
            {facts.map(([Icon, k, v]) => (
              <div key={k}>
                <dt>
                  <Icon className="h-4 w-4" /> {k}
                </dt>
                <dd>{v}</dd>
              </div>
            ))}
          </dl>
        </aside>
      </div>
    </Page>
  );
}
