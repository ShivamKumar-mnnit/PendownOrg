import { Link } from "react-router-dom";
import { ErrorNote, Loading } from "./DataState";
import { DIFFS, diffClass, label, useData } from "../lib/data";

/**
 * "Your progress": coding problems solved, by difficulty. Shown on the practice page and on the
 * account page. `link`: adds a link to the practice page under it.
 */
export default function ProblemProgress({ link = false }) {
  const stats = useData("/problems/stats");
  return (
    <div className="panel">
      <h3 className="dash-h">Your progress</h3>
      {stats.loading && !stats.data ? <Loading /> : stats.error ? <ErrorNote error={stats.error} onRetry={stats.reload} /> : <Progress s={stats.data} />}
      {link && (
        <Link className="btn ghost sm" to="/problems" style={{ marginTop: 10 }}>
          Practise problems →
        </Link>
      )}
    </div>
  );
}

function Progress({ s }) {
  if (!s) return null;
  const by = s.solvedByDifficulty || {};
  return (
    <>
      <div className="pr-ring">
        <b>{s.solved}</b>
        <span>solved</span>
      </div>
      <ul className="pr-diff">
        {DIFFS.map((d) => (
          <li key={d}>
            <span className={`tag ${diffClass(d)}`}>{label(d)}</span>
            <b>{by[d] ?? 0}</b>
          </li>
        ))}
      </ul>
      <p className="note" style={{ fontSize: 13 }}>
        {s.attempted} attempted · {s.submissions} submissions
      </p>
    </>
  );
}
