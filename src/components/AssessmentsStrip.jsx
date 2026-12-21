import { Link } from "react-router-dom";
import { ArrowRight, CalendarDays, ClipboardCheck, Clock, Trophy } from "lucide-react";
import { fmtMinutes, useAssess } from "../lib/assessments";
import { fmtWhen } from "../lib/data";

/**
 * A short list of assessments for pages that used to point at mock tests: the ones going on now and
 * coming up, or the latest past ones when nothing is planned, with a link to all of them.
 */
export default function AssessmentsStrip({ title = "Assessments", text = "Timed assessments on Anobyt. Enroll before the deadline and take them online.", limit = 4 }) {
  const list = useAssess("/assessments", { pastLimit: limit });
  const d = list.data;
  const live = d ? [...d.ongoing.map((a) => ({ ...a, live: true })), ...d.upcoming] : [];
  const items = (live.length ? live : d?.past || []).slice(0, limit);
  const past = !live.length;

  return (
    <section className="panel as-strip">
      <div className="as-strip-head">
        <div>
          <h3>
            <ClipboardCheck className="h-5 w-5" /> {title}
          </h3>
          <p className="note">{text}</p>
        </div>
        <Link className="btn ghost sm" to="/assessments">
          All assessments <ArrowRight className="h-4 w-4" />
        </Link>
      </div>
      {list.error ? (
        <p className="note">Assessments could not be loaded right now.</p>
      ) : !d ? (
        <p className="note">Loading…</p>
      ) : !items.length ? (
        <p className="note">No assessments yet. New ones are listed on the assessments page.</p>
      ) : (
        <>
          {past && <p className="note as-strip-sub">Nothing scheduled right now. Recent assessments:</p>}
          <ul className="as-strip-list">
            {items.map((a) => (
              <li key={a.id}>
                <Link to={`/assessments/${a.id}`}>
                  <b>
                    {a.title}
                    {a.live && <span className="tag">Live now</span>}
                    {a.rated && (
                      <span className="tag">
                        <Trophy className="h-3 w-3" /> Rated
                      </span>
                    )}
                  </b>
                  <small>
                    <CalendarDays className="h-3.5 w-3.5" /> {fmtWhen(a.startsAt)}
                    <Clock className="h-3.5 w-3.5" /> {fmtMinutes(a.durationMinutes)}
                  </small>
                </Link>
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}
