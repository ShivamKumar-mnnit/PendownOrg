import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { TrendingUp, X } from "lucide-react";
import { RATING_MAX, TIERS, fmtRating, nextTier, tierOf } from "../lib/rating";
import { fmtDay } from "../lib/data";

function useWidth() {
  const ref = useRef(null);
  const [w, setW] = useState(640);
  useEffect(() => {
    if (!ref.current) return;
    const ro = new ResizeObserver(([e]) => setW(Math.max(260, Math.round(e.contentRect.width))));
    ro.observe(ref.current);
    return () => ro.disconnect();
  }, []);
  return [ref, w];
}

/** The top of the y axis: the start of the tier after the best rating reached, at least 1000. */
function axisTop(best) {
  const n = nextTier(best);
  return Math.min(RATING_MAX, Math.max(1000, n ? n.from : RATING_MAX));
}

/** Rating analytics: the rating after every rated contest, the score of each one and the tier ladder. */
export default function ContestRating({ data, onClose }) {
  const contests = data?.contests || [];
  const [style, setStyle] = useState("codechef");
  const rating = data?.rating || 0;
  const tier = tierOf(rating);
  const next = nextTier(rating);
  return (
    <div className="panel rt-panel" id="rating-analytics">
      <div className="rt-head">
        <div>
          <h3>
            <TrendingUp className="h-5 w-5" /> Rating analytics
          </h3>
          <p className="note">The sum of your scores in rated contests, up to {fmtRating(RATING_MAX)}. A score counts once the contest has ended and been scored.</p>
        </div>
        <button type="button" className="btn ghost sm" onClick={onClose} aria-label="Close rating analytics">
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="rt-sum">
        <div>
          <span>Rating</span>
          <b style={{ color: tier.color }}>{fmtRating(rating)}</b>
        </div>
        <div>
          <span>Tier</span>
          <b style={{ color: tier.color }}>{tier.name}</b>
        </div>
        <div>
          <span>Contests</span>
          <b>{contests.length}</b>
        </div>
        <div>
          <span>{next ? `To ${next.name}` : "Top tier"}</span>
          <b>{next ? fmtRating(next.from - rating) : "Reached"}</b>
        </div>
      </div>

      {!contests.length ? (
        <div className="rt-empty">
          <p className="note">
            No rated contests yet. Your graph starts on the day of your first rated contest. <Link className="linkish" to="/assessments">See assessments</Link>
          </p>
        </div>
      ) : (
        <>
          <div className="rt-views" role="tablist" aria-label="Rating graph style">
            {[
              ["codechef", "CodeChef style"],
              ["line", "LeetCode style"],
            ].map(([k, text]) => (
              <button key={k} type="button" role="tab" aria-selected={style === k} className={style === k ? "on" : ""} onClick={() => setStyle(k)}>
                {text}
              </button>
            ))}
          </div>
          {style === "codechef" ? <CodeChefGraph contests={contests} /> : <RatingLine contests={contests} />}
          <ScoreBars contests={contests} />
          <table className="rt-table">
            <caption>Every rated contest</caption>
            <thead>
              <tr>
                <th>Contest</th>
                <th>Ended</th>
                <th>Score</th>
                <th>Rating after</th>
              </tr>
            </thead>
            <tbody>
              {[...contests].reverse().map((c) => (
                <tr key={c.assessmentId}>
                  <td>{c.title}</td>
                  <td>{fmtDay(c.endedAt)}</td>
                  <td>
                    +{fmtRating(c.score)} <small>/ {fmtRating(c.totalMarks)}</small>
                  </td>
                  <td>
                    <span className="rt-dot" style={{ background: tierOf(c.rating).color }} /> {fmtRating(c.rating)} · {tierOf(c.rating).name}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </>
      )}

      <Ladder rating={rating} />
    </div>
  );
}

const PAD = { l: 46, r: 16, t: 14, b: 30 };

/** The rating over time on tier bands, like a LeetCode contest graph. */
function RatingLine({ contests }) {
  const [ref, w] = useWidth();
  const [hover, setHover] = useState(null);
  const h = 240;
  const top = axisTop(Math.max(...contests.map((c) => c.rating)));
  const points = [{ rating: 0, start: true, endedAt: null }, ...contests];
  const x = (i) => PAD.l + (points.length === 1 ? 0 : (i / (points.length - 1)) * (w - PAD.l - PAD.r));
  const y = (v) => PAD.t + (1 - v / top) * (h - PAD.t - PAD.b);
  const bands = TIERS.filter((t) => t.from < top).map((t, i, all) => ({ ...t, to: Math.min(top, all[i + 1]?.from ?? top) }));
  const path = points.map((p, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(p.rating).toFixed(1)}`).join(" ");
  const area = `${path} L${x(points.length - 1).toFixed(1)},${y(0)} L${x(0).toFixed(1)},${y(0)} Z`;
  const hp = hover != null ? points[hover] : null;

  return (
    <div className="rt-chart" ref={ref}>
      <h4>Rating over time</h4>
      <svg width={w} height={h} role="img" aria-label={`Rating line from 0 to ${fmtRating(contests.at(-1).rating)} over ${contests.length} contests`} onMouseLeave={() => setHover(null)}>
        {bands.map((b) => (
          <g key={b.name}>
            <rect x={PAD.l} width={w - PAD.l - PAD.r} y={y(b.to)} height={y(b.from) - y(b.to)} fill={b.color} opacity="0.08" />
            <line x1={PAD.l} x2={w - PAD.r} y1={y(b.from)} y2={y(b.from)} stroke={b.color} strokeOpacity="0.35" strokeDasharray="3 4" />
            <text x={PAD.l - 6} y={y(b.from) + 4} textAnchor="end" className="rt-ax">
              {b.from}
            </text>
            {y(b.from) - y(b.to) > 16 && (
              <text x={w - PAD.r - 6} y={y(b.to) + 13} textAnchor="end" className="rt-band" fill={b.color}>
                {b.name}
              </text>
            )}
          </g>
        ))}
        <text x={PAD.l - 6} y={y(top) + 4} textAnchor="end" className="rt-ax">
          {top}
        </text>
        <path d={area} fill="var(--color-accent-solid)" opacity="0.08" />
        <path d={path} fill="none" stroke="var(--color-accent-solid)" strokeWidth="2" strokeLinejoin="round" />
        {points.map((p, i) => (
          <g key={i} onMouseEnter={() => setHover(i)} onClick={() => setHover(i)}>
            <rect x={x(i) - 14} y={PAD.t} width="28" height={h - PAD.t - PAD.b} fill="transparent" />
            {hover === i && <line x1={x(i)} x2={x(i)} y1={PAD.t} y2={h - PAD.b} stroke="var(--color-border)" />}
            <circle cx={x(i)} cy={y(p.rating)} r={hover === i ? 6 : 4.5} fill={p.start ? "var(--color-card)" : tierOf(p.rating).color} stroke="var(--color-card)" strokeWidth="2" />
          </g>
        ))}
        {(w - PAD.l - PAD.r) / contests.length >= 48 &&
          contests.map((c, i) => (
            <text key={c.assessmentId} x={x(i + 1)} y={h - 10} textAnchor="middle" className="rt-ax">
              {new Date(c.endedAt).toLocaleDateString(undefined, { day: "numeric", month: "short" })}
            </text>
          ))}
        <text x={x(0)} y={h - 10} textAnchor="middle" className="rt-ax">
          Start
        </text>
      </svg>
      {hp && (
        <div className="rt-tip" style={{ left: Math.min(Math.max(x(hover), 90), w - 90), top: y(hp.rating) - 10 }}>
          {hp.start ? (
            <b>Start · 0</b>
          ) : (
            <>
              <b>{hp.title}</b>
              <span>
                {fmtDay(hp.endedAt)} · +{fmtRating(hp.score)}
              </span>
              <span style={{ color: tierOf(hp.rating).color }}>
                Rating {fmtRating(hp.rating)} · {tierOf(hp.rating).name}
              </span>
            </>
          )}
        </div>
      )}
    </div>
  );
}

const RANGES = [
  ["all", "All", null],
  ["1y", "1 year", 365],
  ["6m", "6 months", 182],
  ["3m", "3 months", 91],
];
const DAY = 86400000;

/**
 * Like CodeChef's rating graph: solid tier bands behind the line, contests placed by their date,
 * white points, the highest rating marked, and a time range to zoom in.
 */
function CodeChefGraph({ contests }) {
  const [ref, w] = useWidth();
  const [hover, setHover] = useState(null);
  const [range, setRange] = useState("all");
  const h = 300;
  const P = { l: 52, r: 18, t: 16, b: 34 };
  const days = RANGES.find(([k]) => k === range)[2];
  const last = new Date(contests.at(-1).endedAt).getTime();
  const shown = days ? contests.filter((c) => new Date(c.endedAt).getTime() >= last - days * DAY) : contests;
  const pts = shown.length ? shown : contests.slice(-1);
  const t0 = new Date(pts[0].endedAt).getTime();
  const t1 = new Date(pts.at(-1).endedAt).getTime();
  const span = Math.max(t1 - t0, 14 * DAY);
  const from = t0 - span * 0.04;
  const to = t0 + span * 1.04;
  const lo = Math.max(0, Math.floor((Math.min(...pts.map((c) => c.rating)) - 100) / 500) * 500);
  const hi = axisTop(Math.max(...pts.map((c) => c.rating)));
  const x = (t) => P.l + ((t - from) / (to - from)) * (w - P.l - P.r);
  const y = (v) => P.t + (1 - (v - lo) / (hi - lo)) * (h - P.t - P.b);
  const bands = TIERS.map((t, i) => ({ ...t, to: TIERS[i + 1]?.from ?? RATING_MAX })).filter((b) => b.to > lo && b.from < hi);
  const best = pts.reduce((m, c) => (c.rating > m.rating ? c : m), pts[0]);
  const line = pts.map((c, i) => `${i ? "L" : "M"}${x(new Date(c.endedAt).getTime()).toFixed(1)},${y(c.rating).toFixed(1)}`).join(" ");
  // Month ticks, thinned out so the labels never touch.
  const ticks = [];
  const d = new Date(from);
  d.setDate(1);
  d.setHours(0, 0, 0, 0);
  d.setMonth(d.getMonth() + 1);
  for (; d.getTime() <= to; d.setMonth(d.getMonth() + 1)) ticks.push(d.getTime());
  const every = Math.max(1, Math.ceil((ticks.length * 64) / (w - P.l - P.r)));
  const hc = hover != null ? pts[hover] : null;

  return (
    <div className="rt-chart cc" ref={ref}>
      <div className="cc-head">
        <h4>
          Rating graph <small>Highest {fmtRating(best.rating)} · {tierOf(best.rating).name}</small>
        </h4>
        <div className="cc-range" role="group" aria-label="Time range">
          {RANGES.map(([k, text]) => (
            <button key={k} type="button" className={range === k ? "on" : ""} aria-pressed={range === k} onClick={() => (setRange(k), setHover(null))}>
              {text}
            </button>
          ))}
        </div>
      </div>
      <svg width={w} height={h} role="img" aria-label={`Rating graph of ${pts.length} contests, highest ${fmtRating(best.rating)}`} onMouseLeave={() => setHover(null)}>
        <defs>
          <clipPath id="cc-plot">
            <rect x={P.l} y={P.t} width={w - P.l - P.r} height={h - P.t - P.b} />
          </clipPath>
        </defs>
        <g clipPath="url(#cc-plot)">
          {bands.map((b) => (
            <rect key={b.name} x={P.l} width={w - P.l - P.r} y={y(Math.min(b.to, hi))} height={y(Math.max(b.from, lo)) - y(Math.min(b.to, hi))} fill={b.color} className="cc-band" />
          ))}
          {bands.map((b) => {
            const top = y(Math.min(b.to, hi));
            const height = y(Math.max(b.from, lo)) - top;
            return (
              height > 18 && (
                <text key={b.name} x={P.l + 8} y={top + 14} className="cc-band-name" fill={b.color}>
                  {b.name}
                </text>
              )
            );
          })}
        </g>
        {bands.map((b) =>
          b.from > lo ? (
            <text key={b.name} x={P.l - 6} y={y(b.from) + 4} textAnchor="end" className="rt-ax">
              {b.from}
            </text>
          ) : null,
        )}
        <text x={P.l - 6} y={y(lo) + 4} textAnchor="end" className="rt-ax">
          {lo}
        </text>
        <text x={P.l - 6} y={y(hi) + 4} textAnchor="end" className="rt-ax">
          {hi}
        </text>
        <line x1={P.l} x2={w - P.r} y1={h - P.b} y2={h - P.b} className="cc-axis" />
        {ticks.map((t, i) =>
          i % every ? null : (
            <g key={t}>
              <line x1={x(t)} x2={x(t)} y1={h - P.b} y2={h - P.b + 5} className="cc-axis" />
              <text x={x(t)} y={h - P.b + 18} textAnchor="middle" className="rt-ax">
                {new Date(t).toLocaleDateString(undefined, { month: "short", year: "2-digit" })}
              </text>
            </g>
          ),
        )}
        <path d={line} fill="none" className="cc-line" strokeWidth="2" strokeLinejoin="round" />
        {pts.map((c, i) => {
          const cx = x(new Date(c.endedAt).getTime());
          const cy = y(c.rating);
          return (
            <g key={c.assessmentId} onMouseEnter={() => setHover(i)} onClick={() => setHover(i)}>
              <circle cx={cx} cy={cy} r="14" fill="transparent" />
              <circle cx={cx} cy={cy} r={hover === i ? 6 : 4} className="cc-point" strokeWidth="2" />
            </g>
          );
        })}
        <g>
          <circle cx={x(new Date(best.endedAt).getTime())} cy={y(best.rating)} r="9" fill="none" stroke={tierOf(best.rating).color} strokeWidth="2" />
        </g>
      </svg>
      {hc && (
        <div className="rt-tip" style={{ left: Math.min(Math.max(x(new Date(hc.endedAt).getTime()), 100), w - 100), top: y(hc.rating) - 12 }}>
          <b>{hc.title}</b>
          <span>{fmtDay(hc.endedAt)}</span>
          <span style={{ color: tierOf(hc.rating).color }}>
            Rating {fmtRating(hc.rating)} (+{fmtRating(hc.score)}) · {tierOf(hc.rating).name}
          </span>
        </div>
      )}
    </div>
  );
}

/** One pillar per contest: its score, coloured by the tier reached after it. */
function ScoreBars({ contests }) {
  const [ref, w] = useWidth();
  const [hover, setHover] = useState(null);
  const h = 200;
  const max = Math.max(10, ...contests.map((c) => c.score));
  const n = contests.length;
  const slot = (w - PAD.l - PAD.r) / n;
  const bw = Math.max(6, Math.min(44, slot - 8));
  const y = (v) => PAD.t + (1 - v / max) * (h - PAD.t - PAD.b);
  const ticks = [0, max / 2, max];
  const hc = hover != null ? contests[hover] : null;

  return (
    <div className="rt-chart" ref={ref}>
      <h4>Score per contest</h4>
      <svg width={w} height={h} role="img" aria-label={`Scores of ${n} contests`} onMouseLeave={() => setHover(null)}>
        {ticks.map((t) => (
          <g key={t}>
            <line x1={PAD.l} x2={w - PAD.r} y1={y(t)} y2={y(t)} stroke="var(--color-border)" strokeOpacity="0.7" />
            <text x={PAD.l - 6} y={y(t) + 4} textAnchor="end" className="rt-ax">
              {fmtRating(t)}
            </text>
          </g>
        ))}
        {contests.map((c, i) => {
          const cx = PAD.l + slot * i + slot / 2;
          const bh = Math.max(2, y(0) - y(c.score));
          const r = Math.min(4, bw / 2, bh);
          const x0 = cx - bw / 2;
          const yt = y(0) - bh;
          return (
            <g key={c.assessmentId} onMouseEnter={() => setHover(i)} onClick={() => setHover(i)}>
              <rect x={PAD.l + slot * i} y={PAD.t} width={slot} height={h - PAD.t - PAD.b} fill="transparent" />
              <path
                d={`M${x0},${y(0)} V${yt + r} Q${x0},${yt} ${x0 + r},${yt} H${x0 + bw - r} Q${x0 + bw},${yt} ${x0 + bw},${yt + r} V${y(0)} Z`}
                fill={tierOf(c.rating).color}
                opacity={hover == null || hover === i ? 1 : 0.55}
              />
              {slot >= 48 && (
                <text x={cx} y={h - 10} textAnchor="middle" className="rt-ax">
                  {new Date(c.endedAt).toLocaleDateString(undefined, { day: "numeric", month: "short" })}
                </text>
              )}
            </g>
          );
        })}
      </svg>
      {hc && (
        <div className="rt-tip" style={{ left: Math.min(Math.max(PAD.l + slot * hover + slot / 2, 90), w - 90), top: y(hc.score) - 10 }}>
          <b>{hc.title}</b>
          <span>
            Score {fmtRating(hc.score)} of {fmtRating(hc.totalMarks)}
          </span>
          <span style={{ color: tierOf(hc.rating).color }}>
            Rating after {fmtRating(hc.rating)} · {tierOf(hc.rating).name}
          </span>
        </div>
      )}
    </div>
  );
}

/** All tiers up to 5000, the current one marked. */
function Ladder({ rating }) {
  const current = tierOf(rating).name;
  return (
    <div className="rt-ladder">
      <h4>Tiers</h4>
      <div className="rt-bar" aria-hidden="true">
        {TIERS.map((t, i) => {
          const to = TIERS[i + 1]?.from ?? RATING_MAX;
          return <span key={t.name} style={{ flex: to - t.from, background: t.color }} />;
        })}
        <i style={{ left: `${Math.min(100, (rating / RATING_MAX) * 100)}%` }} />
      </div>
      <ul>
        {TIERS.map((t, i) => {
          const to = TIERS[i + 1]?.from;
          return (
            <li key={t.name} className={t.name === current ? "on" : ""}>
              <span className="rt-dot" style={{ background: t.color }} />
              <b>{t.name}</b>
              <small>{to ? `${t.from} – ${to - 1}` : `${t.from}+`}</small>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
