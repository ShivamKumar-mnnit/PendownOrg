import { useEffect, useMemo, useRef, useState } from "react";
import { CalendarDays, Flame } from "lucide-react";
import { useData } from "../lib/data";

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const pad = (n) => String(n).padStart(2, "0");
const key = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const fmt = (d) => d.toLocaleDateString(undefined, { weekday: "short", day: "numeric", month: "short", year: "numeric" });

/** Green intensity from the count, relative to the busiest day (like GitHub's contribution graph). */
function level(count, max) {
  if (!count) return 0;
  if (max <= 4) return Math.min(count, 4);
  return Math.min(4, Math.ceil((count / max) * 4));
}

/** A year of activity, one square per day, weeks as columns from Sunday to Saturday. */
export default function ActivityCalendar() {
  const cal = useData("/activities/me/calendar", { days: 365 });
  const streak = useData("/activities/me/streak");
  const [tip, setTip] = useState(null);
  const scroller = useRef(null);
  const [cell, setCell] = useState(12);

  // Squares grow to fill the card on wide screens (up to 18px) and keep at least 10px on phones, where it scrolls.
  useEffect(() => {
    const el = scroller.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setCell(Math.max(10, Math.min(18, Math.floor((e.contentRect.width - 34) / 53 - 3)))));
    ro.observe(el);
    return () => ro.disconnect();
  }, [cal.error]);

  const { weeks, months, total, activeDays, max } = useMemo(() => {
    const counts = new Map((cal.data || []).map((d) => [d.date, d.count]));
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const start = new Date(today);
    start.setDate(start.getDate() - 364);
    start.setDate(start.getDate() - start.getDay()); // back to Sunday
    const weeks = [];
    const months = [];
    let total = 0;
    let activeDays = 0;
    let max = 0;
    for (const d = new Date(start); d <= today; ) {
      const week = [];
      for (let i = 0; i < 7; i++) {
        const day = new Date(d);
        const count = day <= today ? counts.get(key(day)) || 0 : null;
        if (count) {
          total += count;
          activeDays++;
          max = Math.max(max, count);
        }
        if (day.getDate() === 1 && day <= today) months.push({ col: weeks.length, label: MONTHS[day.getMonth()] });
        week.push({ day, count });
        d.setDate(d.getDate() + 1);
      }
      weeks.push(week);
    }
    return { weeks, months, total, activeDays, max };
  }, [cal.data]);

  // On a narrow screen show the latest weeks first.
  useEffect(() => {
    if (scroller.current) scroller.current.scrollLeft = scroller.current.scrollWidth;
  }, [weeks.length, cal.data]);

  function show(e, cell) {
    const box = scroller.current.parentElement.getBoundingClientRect();
    const r = e.currentTarget.getBoundingClientRect();
    setTip({ x: r.left - box.left + r.width / 2, y: r.top - box.top, cell });
  }

  return (
    <div className="panel act-cal" style={{ marginTop: 20 }}>
      <div className="act-head">
        <h3>
          <CalendarDays className="h-5 w-5" /> {cal.loading ? "Your activity" : `${total.toLocaleString()} ${total === 1 ? "activity" : "activities"} in the last year`}
        </h3>
        <div className="act-stats">
          <span>
            Active days <b>{activeDays}</b>
          </span>
          {streak.data && (
            <>
              <span>
                <Flame className="h-4 w-4" /> Current streak <b>{streak.data.current}</b>
              </span>
              <span>
                Longest streak <b>{streak.data.longest}</b>
              </span>
            </>
          )}
        </div>
      </div>
      {cal.error ? (
        <p className="note">Your activity could not be loaded. {cal.error.message}</p>
      ) : (
        <div className="act-wrap">
          <div className="act-scroll" ref={scroller} onMouseLeave={() => setTip(null)}>
            <div className="act-grid" style={{ "--weeks": weeks.length, "--c": `${cell}px` }}>
              <div className="act-months">
                {months.map((m) => (
                  <span key={m.col + m.label} style={{ gridColumn: m.col + 1 }}>
                    {m.label}
                  </span>
                ))}
              </div>
              <div className="act-days">
                <span />
                <span>Mon</span>
                <span />
                <span>Wed</span>
                <span />
                <span>Fri</span>
                <span />
              </div>
              <div className="act-cells" role="grid" aria-label="Activity per day in the last year">
                {weeks.map((w, i) => (
                  <div key={i} role="row">
                    {w.map((c) =>
                      c.count === null ? (
                        <i key={c.day.getTime()} className="none" />
                      ) : (
                        <i
                          key={c.day.getTime()}
                          role="gridcell"
                          className={`l${level(c.count, max)}`}
                          aria-label={`${c.count} on ${fmt(c.day)}`}
                          onMouseEnter={(e) => show(e, c)}
                          onClick={(e) => show(e, c)}
                        />
                      ),
                    )}
                  </div>
                ))}
              </div>
            </div>
          </div>
          {tip && (
            <div className="act-tip" style={{ left: tip.x, top: tip.y }}>
              <b>{tip.cell.count ? `${tip.cell.count} ${tip.cell.count === 1 ? "activity" : "activities"}` : "No activity"}</b> on {fmt(tip.cell.day)}
            </div>
          )}
          <div className="act-legend">
            <span className="note">Problems solved and attempted, MCQs, tests, resources and study tasks</span>
            <span className="act-scale">
              Less <i className="l0" />
              <i className="l1" />
              <i className="l2" />
              <i className="l3" />
              <i className="l4" /> More
            </span>
          </div>
        </div>
      )}
    </div>
  );
}
