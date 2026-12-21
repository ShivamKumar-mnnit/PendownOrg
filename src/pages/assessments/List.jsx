import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { CalendarDays, Clock, LayoutDashboard, ListChecks, Plus, Settings2, Trophy } from "lucide-react";
import { Page } from "../../components/ui";
import { ErrorNote, Loading } from "../../components/DataState";
import { isAdminRole, useAccount } from "../../lib/account";
import { fmtMinutes, num, plural, useAssess, useServerNow } from "../../lib/assessments";
import { fmtWhen, itemsOf } from "../../lib/data";
import { usePageSEO } from "../../lib/seo";
import { EntryAction, PhaseTag, RatedTag } from "./parts";

// All published assessments. The ones going on now come first, without a heading, then Upcoming
// (soonest first), then Past (latest first). Admins also see their drafts and the buttons to
// create and manage.

function Row({ a, entry, now, managed, onChange, onError }) {
  return (
    <li className={`as-row${a.phase === "ONGOING" ? " live" : ""}`}>
      <div className="as-date" aria-hidden="true">
        <b>{new Date(a.startsAt).getDate()}</b>
        <span>{new Date(a.startsAt).toLocaleDateString(undefined, { month: "short" })}</span>
      </div>
      <div className="as-row-main">
        <div className="as-row-title">
          <Link className="as-cover" to={`/assessments/${a.id}`}>
            {a.title}
          </Link>
          {a.phase === "ONGOING" && <PhaseTag phase="ONGOING" />}
          {a.rated && <RatedTag />}
        </div>
        <div className="as-metas">
          <span>
            <CalendarDays className="h-3.5 w-3.5" /> {fmtWhen(a.startsAt)}
          </span>
          <span>
            <Clock className="h-3.5 w-3.5" /> {fmtMinutes(a.durationMinutes)}
          </span>
          <span>
            <ListChecks className="h-3.5 w-3.5" /> {plural(a.questionCount, "question")}
          </span>
          <span>
            <Trophy className="h-3.5 w-3.5" /> {num(a.totalMarks)} marks
          </span>
        </div>
      </div>
      <div className="as-row-side">
        {managed && (
          <Link className="btn ghost sm" to={`/assessments/${a.id}/manage`}>
            <Settings2 className="h-4 w-4" /> Manage
          </Link>
        )}
        <EntryAction a={a} entry={entry} now={now} onChange={onChange} onError={onError} />
      </div>
    </li>
  );
}

export default function List() {
  usePageSEO({ title: "Assessments", description: "Live, upcoming and past assessments on Anobyt. Enroll, take the test online and get scored.", path: "/assessments" });
  const { user, loaded } = useAccount();
  const admin = isAdminRole(user);
  const list = useAssess("/assessments", { pastLimit: 30 });
  const mine = useAssess(user ? "/my/assessments" : null);
  const managed = useAssess(admin ? "/admin/assessments" : null, { size: 100 });
  const [changed, setChanged] = useState({}); // entries after enrolling here
  const [err, setErr] = useState(null);
  const now = useServerNow(list.data?.serverTime);

  const entries = useMemo(() => ({ ...Object.fromEntries(itemsOf(mine.data).map((e) => [e.assessment.id, e])), ...changed }), [mine.data, changed]);
  const own = itemsOf(managed.data);
  const ownIds = useMemo(() => new Set(itemsOf(managed.data).map((a) => a.id)), [managed.data]);
  const drafts = own.filter((a) => a.phase === "DRAFT");

  // The page stays open while assessments begin and end, so they are sorted by the running clock.
  const all = list.data ? [...list.data.ongoing, ...list.data.upcoming, ...list.data.past] : [];
  const phase = (a) => (now < new Date(a.startsAt).getTime() ? "UPCOMING" : now < new Date(a.endsAt).getTime() ? "ONGOING" : "ENDED");
  const groups = { ONGOING: [], UPCOMING: [], ENDED: [] };
  for (const a of all) groups[phase(a)].push({ ...a, phase: phase(a) });

  const rows = (items) => (
    <ul className="as-rows">
      {items.map((a) => (
        <Row key={a.id} a={a} entry={entries[a.id]} now={now} managed={ownIds.has(a.id)} onError={setErr} onChange={(e) => setChanged((c) => ({ ...c, [a.id]: e }))} />
      ))}
    </ul>
  );

  return (
    <Page>
      <header className="as-head">
        <div>
          <h1>Assessments</h1>
          <p>Enroll before the deadline, then take the test online in its start window.</p>
        </div>
        {admin && (
          <div className="as-head-act">
            <Link className="btn ghost" to="/assessments/dashboard">
              <LayoutDashboard className="h-4 w-4" /> Dashboard
            </Link>
            <Link className="btn" to="/assessments/new">
              <Plus className="h-4 w-4" /> Create
            </Link>
          </div>
        )}
      </header>
      <ErrorNote error={err || mine.error || managed.error} />
      {list.error ? (
        <ErrorNote error={list.error} onRetry={list.reload} />
      ) : !list.data || !loaded ? (
        <Loading />
      ) : (
        <>
          {groups.ONGOING.length > 0 && (
            <section className="asm-sec" aria-label="Going on now">
              {rows(groups.ONGOING)}
            </section>
          )}
          <section className="asm-sec">
            <h2>Upcoming</h2>
            {groups.UPCOMING.length ? rows(groups.UPCOMING) : <p className="asm-empty">No upcoming assessments right now.</p>}
          </section>
          <section className="asm-sec">
            <h2>Past</h2>
            {groups.ENDED.length ? rows(groups.ENDED) : <p className="asm-empty">No past assessments yet.</p>}
          </section>
          {drafts.length > 0 && (
            <section className="asm-sec">
              <h2>Your drafts</h2>
              <ul className="as-rows">
                {drafts.map((a) => (
                  <li key={a.id} className="as-row">
                    <div className="as-row-main">
                      <div className="as-row-title">
                        <Link className="as-cover" to={`/assessments/${a.id}/manage`}>
                          {a.title}
                        </Link>
                        <PhaseTag phase="DRAFT" />
                      </div>
                      <div className="as-metas">
                        <span>
                          <CalendarDays className="h-3.5 w-3.5" /> {fmtWhen(a.startsAt)}
                        </span>
                        <span>
                          <ListChecks className="h-3.5 w-3.5" /> {plural(a.questionCount, "question")}
                        </span>
                        <span>
                          <Trophy className="h-3.5 w-3.5" /> {num(a.totalMarks)} marks
                        </span>
                      </div>
                    </div>
                    <div className="as-row-side">
                      <Link className="btn ghost sm" to={`/assessments/${a.id}/build`}>
                        Continue editing
                      </Link>
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </>
      )}
    </Page>
  );
}
