import { useState } from "react";
import { Link } from "react-router-dom";
import { CalendarDays, ClipboardCheck, Clock, FileCheck2, Plus, Radio, Search, Star, Users } from "lucide-react";
import { Page } from "../../components/ui";
import { Empty, ErrorNote, Loading, Pager } from "../../components/DataState";
import { num, plural, useAssess } from "../../lib/assessments";
import { fmtWhen, itemsOf } from "../../lib/data";
import { usePageSEO } from "../../lib/seo";
import { Tile } from "./Analytics";
import { Crumbs, PhaseTag, Stars } from "./parts";

// The numbers of all assessments an admin manages, and one small card for each of them. A card
// opens the analytics of that assessment, or its panel while there is nothing to analyse yet.

const PHASES = [["", "All"], ["ONGOING", "Live"], ["UPCOMING", "Upcoming"], ["ENDED", "Ended"], ["DRAFT", "Drafts"]];

export default function Dashboard() {
  usePageSEO({ title: "Assessment dashboard", description: "Results of your assessments.", path: "/assessments/dashboard", noindex: true });
  const d = useAssess("/admin/dashboard");
  const [phase, setPhase] = useState("");
  const [q, setQ] = useState("");
  const [page, setPage] = useState(0);
  const list = useAssess("/admin/assessments", { phase, q: q.trim(), page, size: 12 });
  const items = itemsOf(list.data);
  const n = d.data;
  const top = n?.mostTaken || [];
  const most = Math.max(1, ...top.map((x) => x.submissions));

  return (
    <Page narrow={1240}>
      <Crumbs items={[["Assessments", "/assessments"], ["Dashboard"]]} />
      <header className="as-head">
        <h1>Dashboard</h1>
        <Link className="btn" to="/assessments/new">
          <Plus className="h-4 w-4" /> Create
        </Link>
      </header>
      <ErrorNote error={d.error} onRetry={d.reload} />
      {d.loading && !n && <Loading />}
      {n && (
        <div className="dsh">
          <div className="tiles two-rows">
            <Tile icon={Users} tone="t1" label="Total students" value={n.students.toLocaleString("en-IN")} hint="Enrolled at least once" />
            <Tile icon={Star} tone="t6" label="Current student rating" value={n.averageRating ? num(n.averageRating) : "—"}>
              {n.averageRating ? <Stars value={n.averageRating} size={14} /> : <small>No ratings yet</small>}
            </Tile>
            <Tile icon={FileCheck2} tone="t2" label="Tests submitted" value={n.submissions.toLocaleString("en-IN")} />
            <Tile icon={Clock} tone="t5" label="Total test time (mins)" value={n.minutesTaken.toLocaleString("en-IN")} />
            <Tile icon={ClipboardCheck} tone="t3" label="Assessments" value={n.assessments} />
            <Tile icon={Radio} tone="t4" label="Live now" value={n.live} hint={`${n.upcoming} upcoming`} />
          </div>
          <section className="panel dsh-top">
            <h2 className="as-h2">Most taken assessments</h2>
            {top.length ? (
              <ol>
                {top.map((x) => (
                  <li key={x.id}>
                    <Link to={`/assessments/${x.id}/manage?tab=analytics`}>{x.title}</Link>
                    <b>{x.submissions}</b>
                    <span className="hbar" data-tip={plural(x.submissions, "submission")}>
                      <i style={{ width: `${(x.submissions / most) * 100}%` }} />
                    </span>
                  </li>
                ))}
              </ol>
            ) : (
              <p className="note">The assessments with the most submissions appear here.</p>
            )}
          </section>
        </div>
      )}

      <div className="as-sub" style={{ marginTop: 30 }}>
        <h2>Assessments</h2>
        <div className="seg" style={{ margin: 0 }}>
          {PHASES.map(([id, text]) => (
            <button key={id} type="button" className={phase === id ? "on" : ""} aria-pressed={phase === id} onClick={() => { setPhase(id); setPage(0); }}>
              {text}
            </button>
          ))}
        </div>
        <label className="as-search">
          <Search className="h-4 w-4" />
          <input type="search" placeholder="Search" aria-label="Search assessments" value={q} onChange={(e) => { setQ(e.target.value); setPage(0); }} />
        </label>
      </div>
      <ErrorNote error={list.error} onRetry={list.reload} />
      {list.loading && !list.data ? (
        <Loading />
      ) : !items.length && !list.error ? (
        <Empty title={phase || q ? "Nothing found" : "No assessments yet"}>{!phase && !q && "Create your first one with the button above."}</Empty>
      ) : (
        <ul className="dsh-cards">
          {items.map((a) => (
            <li key={a.id} className="dsh-card">
              <div className="dsh-card-top">
                <PhaseTag phase={a.phase} />
                {a.counts.averageRating ? (
                  <span className="dsh-rate">
                    <Star size={14} /> {num(a.counts.averageRating)}
                  </span>
                ) : null}
              </div>
              <Link className="as-cover" to={`/assessments/${a.id}/manage${a.phase === "ENDED" ? "?tab=analytics" : ""}`}>
                {a.title}
              </Link>
              <small>
                <CalendarDays className="h-3.5 w-3.5" /> {fmtWhen(a.startsAt)}
              </small>
              <dl>
                <div>
                  <dt>Enrolled</dt>
                  <dd>{a.counts.enrolled}</dd>
                </div>
                <div>
                  <dt>Submitted</dt>
                  <dd>{a.counts.submitted}</dd>
                </div>
                <div>
                  <dt>Scored</dt>
                  <dd>{a.counts.scored}</dd>
                </div>
              </dl>
            </li>
          ))}
        </ul>
      )}
      <Pager data={list.data} page={page} setPage={setPage} />
    </Page>
  );
}
