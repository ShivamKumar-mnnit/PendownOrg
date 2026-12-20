import { useEffect, useState } from "react";
import { Award, Clock, Gauge, Medal, Star, TimerOff, Trophy, UserCheck, Users } from "lucide-react";
import { Empty, ErrorNote, Loading } from "../../components/DataState";
import { TYPES, apost, fmtSeconds, num, plural, useAssess } from "../../lib/assessments";
import { fmtDay, fmtWhen } from "../../lib/data";
import { Stars } from "./parts";
import { ScoreCell } from "./Students";

// The results of one assessment: marks, questions, time, rating and the ranking of the students.
// Charts use one hue, because each shows one measure; every value is also written as text.

const pct = (part, whole) => (whole ? Math.round((part / whole) * 100) : 0);

export function Tile({ icon: Icon, tone, label, value, hint, children }) {
  return (
    <div className="tile">
      <span className={`tile-ic ${tone}`}>
        <Icon className="h-5 w-5" />
      </span>
      <div>
        <span>{label}</span>
        <b>{value}</b>
        {children}
        {hint && <small>{hint}</small>}
      </div>
    </div>
  );
}

export default function Analytics({ view }) {
  const a = view.assessment;
  const r = useAssess(view.phase === "ENDED" ? `/admin/assessments/${a.id}/analytics` : null);
  const [err, setErr] = useState(null);
  const [all, setAll] = useState(false);
  const d = r.data;
  const { reload } = r;
  const waiting = d?.waiting || 0;
  useEffect(() => {
    if (!waiting) return;
    const t = setInterval(reload, 4000);
    return () => clearInterval(t);
  }, [waiting, reload]);

  if (view.phase !== "ENDED") return <Empty title="Analytics open after the assessment">They are ready when it has ended: {fmtWhen(a.endsAt)}.</Empty>;
  if (r.error && !d) return <ErrorNote error={r.error} onRetry={reload} />;
  if (!d) return <Loading />;
  const c = d.counts;
  if (!c.submitted) return <Empty title="Nobody submitted this assessment">{plural(c.enrolled, "student")} enrolled.</Empty>;

  async function scoreAll() {
    setErr(null);
    try {
      await apost(`/admin/assessments/${a.id}/score`);
      reload();
    } catch (e) {
      setErr(e);
    }
  }
  const open = c.submitted - c.scored - waiting;
  const s = d.scores;
  const ranked = d.students.filter((x) => x.status === "SUBMITTED").sort((x, y) => (x.rank || 1e9) - (y.rank || 1e9));
  const shown = all ? ranked : ranked.slice(0, 10);

  return (
    <div className="ana">
      <ErrorNote error={err} />
      {waiting > 0 ? (
        <p className="note" role="status">
          Scoring is running, {plural(waiting, "submission")} left. This page updates by itself.
        </p>
      ) : (
        open > 0 && (
          <div className="ana-call">
            <span>
              {plural(open, "submission")} {open === 1 ? "has" : "have"} no marks yet. Marks, ranking and question results need scoring.
            </span>
            <button type="button" className="btn sm" disabled={!d.scoringOpen} onClick={scoreAll}>
              <Award className="h-4 w-4" /> Score all
            </button>
          </div>
        )
      )}

      <div className="tiles">
        <Tile icon={Users} tone="t1" label="Enrolled" value={c.enrolled} hint={`${c.started} started (${pct(c.started, c.enrolled)}%)`} />
        <Tile icon={UserCheck} tone="t2" label="Submitted" value={c.submitted} hint={`${c.scored} scored`} />
        <Tile icon={Gauge} tone="t3" label="Average score" value={s ? `${num(s.average)} / ${num(d.totalMarks)}` : "—"} hint={s && `${num(s.averagePercentage)}%, median ${num(s.median)}`} />
        <Tile icon={Trophy} tone="t4" label="Highest score" value={s ? num(s.highest) : "—"} hint={s && `Lowest ${num(s.lowest)}`} />
        <Tile icon={Clock} tone="t5" label="Average time taken" value={fmtSeconds(d.averageSeconds)} hint={`of ${a.durationMinutes} min`} />
        <Tile icon={Star} tone="t6" label="Average rating" value={d.feedback.average ? num(d.feedback.average) : "—"} hint={plural(d.feedback.count, "rating")} />
        <Tile icon={TimerOff} tone="t7" label="Ran out of time" value={d.timeUp} hint={`${d.leftTest} closed for leaving the test`} />
      </div>

      <div className="ana-two">
        <section className="panel">
          <h2 className="as-h2">Score distribution</h2>
          <p className="ana-sub">Students by percentage of the total score</p>
          {s ? <Distribution buckets={d.distribution} total={c.scored} /> : <p className="note">Available after scoring.</p>}
        </section>
        <section className="panel">
          <h2 className="as-h2">Ratings and feedback</h2>
          {d.feedback.count ? <Feedback f={d.feedback} /> : <p className="note">No student has rated this assessment yet.</p>}
        </section>
      </div>

      <Questions d={d} scored={c.scored} submitted={c.submitted} />

      <section className="panel">
        <div className="as-sub" style={{ margin: 0 }}>
          <h2 className="as-h2">Ranking</h2>
        </div>
        {!c.scored && <p className="ana-sub">The order is by marks once you have scored.</p>}
        <div className="as-scroll">
          <table className="as-table">
            <thead>
              <tr>
                <th>Rank</th>
                <th>Student</th>
                <th>College</th>
                <th className="n">Score</th>
                <th aria-label="Score as a bar" />
                <th className="n">Time taken</th>
                <th className="n">Exits</th>
              </tr>
            </thead>
            <tbody>
              {shown.map((x) => (
                <tr key={x.entryId}>
                  <td>
                    <span className={`rank${x.rank <= 3 ? " top" : ""}`}>
                      {x.rank <= 3 && <Medal className="h-4 w-4" />} {x.rank || "—"}
                    </span>
                  </td>
                  <td>
                    <b>{x.name}</b>
                    <small>{x.email}</small>
                  </td>
                  <td>{x.college || "—"}</td>
                  <td className="n">
                    <ScoreCell s={x} />
                  </td>
                  <td className="bar-cell">
                    <span className="hbar">
                      <i style={{ width: `${x.percentage || 0}%` }} />
                    </span>
                  </td>
                  <td className="n">{fmtSeconds(x.secondsTaken)}</td>
                  <td className="n">{x.exits}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {ranked.length > 10 && (
          <button type="button" className="linkish" onClick={() => setAll(!all)}>
            {all ? "Show the first 10" : `Show all ${ranked.length}`}
          </button>
        )}
      </section>
    </div>
  );
}

function Distribution({ buckets, total }) {
  const max = Math.max(1, ...buckets.map((b) => b.students));
  return (
    <div className="cols" role="img" aria-label={buckets.filter((b) => b.students).map((b) => `${b.from} to ${b.to} percent: ${plural(b.students, "student")}`).join(", ")}>
      {buckets.map((b) => (
        <div key={b.from} className="col" tabIndex={0} data-tip={`${b.from}–${b.to}%: ${plural(b.students, "student")} (${pct(b.students, total)}%)`}>
          <span className="col-bar">
            {b.students > 0 && <b>{b.students}</b>}
            <i style={{ height: `${(b.students / max) * 100}%` }} />
          </span>
          <small>{b.from}</small>
        </div>
      ))}
    </div>
  );
}

function Feedback({ f }) {
  const max = Math.max(1, ...f.stars);
  return (
    <>
      <div className="fb">
        <div className="fb-avg">
          <b>{num(f.average)}</b>
          <Stars value={f.average} size={16} />
          <small>{plural(f.count, "rating")}</small>
        </div>
        <ul className="fb-bars">
          {[5, 4, 3, 2, 1].map((n) => (
            <li key={n} data-tip={`${plural(n, "star")}: ${plural(f.stars[n - 1], "student")}`}>
              <span>
                {n} <Star size={12} aria-label="stars" />
              </span>
              <span className="hbar">
                <i style={{ width: `${(f.stars[n - 1] / max) * 100}%` }} />
              </span>
              <b>{f.stars[n - 1]}</b>
            </li>
          ))}
        </ul>
      </div>
      {f.comments.length > 0 && (
        <ul className="fb-list">
          {f.comments.map((c, i) => (
            <li key={i}>
              <Stars value={c.rating} size={13} /> <small>{fmtDay(c.at)}</small>
              <p>{c.comment}</p>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

function Questions({ d, scored, submitted }) {
  const longest = Math.max(1, ...d.questions.map((q) => q.averageSeconds || 0));
  return (
    <section className="panel">
      <div className="ana-head">
        <h2 className="as-h2">Question by question</h2>
        {scored > 0 && (
          <div className="legend">
            <span>
              <i className="full" /> Full marks
            </span>
            <span>
              <i className="part" /> Part of the marks
            </span>
            <span>
              <i /> No marks
            </span>
          </div>
        )}
      </div>
      <div className="as-scroll">
        <table className="as-table">
          <thead>
            <tr>
              <th>Question</th>
              <th className="n">Answered</th>
              <th style={{ width: "26%" }}>Result</th>
              <th className="n">Average marks</th>
              <th className="n">Average time</th>
              <th aria-label="Average time as a bar" />
            </tr>
          </thead>
          <tbody>
            {d.questions.map((q) => {
              const none = scored - q.fullMarks - q.partMarks;
              const text = `${q.fullMarks} full, ${q.partMarks} part, ${none} none`;
              return (
                <tr key={q.id}>
                  <td>
                    <b>
                      {q.number}. {q.title}
                    </b>
                    <small>{TYPES[q.type]}</small>
                  </td>
                  <td className="n">
                    {q.answered} <small>{pct(q.answered, submitted)}%</small>
                  </td>
                  <td>
                    {scored ? (
                      <>
                        <span className="stack" data-tip={text} tabIndex={0} role="img" aria-label={text}>
                          {q.fullMarks > 0 && <i className="full" style={{ flexGrow: q.fullMarks }} />}
                          {q.partMarks > 0 && <i className="part" style={{ flexGrow: q.partMarks }} />}
                          {none > 0 && <i style={{ flexGrow: none }} />}
                        </span>
                        <small>{pct(q.fullMarks, scored)}% got full marks</small>
                      </>
                    ) : (
                      "—"
                    )}
                  </td>
                  <td className="n">{q.averageMarks === undefined || q.averageMarks === null ? "—" : `${num(q.averageMarks)} / ${num(q.marks)}`}</td>
                  <td className="n">{fmtSeconds(q.averageSeconds)}</td>
                  <td className="bar-cell">
                    <span className="hbar">
                      <i style={{ width: `${((q.averageSeconds || 0) / longest) * 100}%` }} />
                    </span>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
}
