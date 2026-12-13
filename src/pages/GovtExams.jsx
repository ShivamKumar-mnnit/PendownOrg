import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, Award, Bell, BookOpen, Briefcase, CalendarDays, ClipboardCheck, ExternalLink, Timer, Users } from "lucide-react";
import WhatsAppIcon from "../components/WhatsAppIcon";
import { WorkshopBooking } from "../components/WorkshopKit";
import { CONTACT_EMAIL, buildAdminWaLink, buildMailLink } from "../lib/whatsapp";
import { fmtDay, itemsOf, useData } from "../lib/data";
import { usePageSEO } from "../lib/seo";
import { GOVT_EXAMS, GOVT_FAQ } from "../lib/govExams";

// Government exam page: a plain notice board (latest updates, jobs, results) first, then
// what Anobyt provides for preparation, a practice round and the workshop booking form.

/** Items published in the last 72 hours are "latest" (from the source's publication date). */
const LATEST_HOURS = 72;

const FEEDS = {
  latest: ["/government/latest-updates"],
  jobs: ["/government/jobs", { size: 50 }],
  results: ["/government/results", { size: 20 }],
};

/** Jobs and results from the data service, which imports them every night at 12:00 AM IST. */
function useGovFeed(kind) {
  const { data, loading, error } = useData(...FEEDS[kind]);
  return { items: itemsOf(data), loading, error };
}

/** Unknown publication dates are never "new": the scraper's discovery time doesn't count. */
const isLatest = (ts) => !!ts && Date.now() - new Date(ts).getTime() < LATEST_HOURS * 36e5;

/** One line of details per record, from the fields the spec lists. */
function details(kind, it) {
  if (kind === "results") return [it.organization, it.examinationName, it.examinationStage, it.publishedAt && `Declared ${fmtDay(it.publishedAt)}`];
  return [
    it.organization,
    it.numberOfVacancies && `${it.numberOfVacancies} posts`,
    it.qualification,
    it.applicationLastDate && `Last date ${fmtDay(it.applicationLastDate)}`,
  ];
}
const linkOf = (kind, it) => (kind === "results" ? it.officialResultUrl : it.officialNotificationUrl) || it.sourceUrl;

const time = (d) => (d ? new Date(d).getTime() : NaN);
const startOfToday = () => new Date().setHours(0, 0, 0, 0);

/** Forms still open or opening soon, closest deadline first. */
function openForms(jobs) {
  const today = startOfToday();
  return jobs
    .filter((j) => j.applicationStatus !== "CLOSED" && !(time(j.applicationLastDate) < today))
    .filter((j) => j.applicationStatus === "OPEN" || j.applicationStatus === "UPCOMING" || time(j.applicationLastDate) >= today)
    .sort((a, b) => (time(a.applicationLastDate) || Infinity) - (time(b.applicationLastDate) || Infinity));
}

/** Newest results first. */
const newestResults = (results) => [...results].sort((a, b) => (time(b.publishedAt) || 0) - (time(a.publishedAt) || 0));

function formLine(j) {
  const begins = time(j.applicationStartDate) > Date.now() || j.applicationStatus === "UPCOMING";
  const start = begins ? (j.applicationStartDate ? `applications begin ${fmtDay(j.applicationStartDate)}` : "applications open soon") : "applications open";
  return [j.title, start, j.applicationLastDate && `last date ${fmtDay(j.applicationLastDate)}`].filter(Boolean).join(" · ");
}
const resultLine = (r) => `${r.title}: result out${r.publishedAt ? ` (${fmtDay(r.publishedAt)})` : ""}`;

/** One running news line under the navbar. Pauses on hover; static for reduced motion. */
function Ticker({ label, tone, items, line, kind, feed, empty }) {
  const list = items.slice(0, 15);
  const run = (copy) => (
    <div aria-hidden={copy || undefined}>
      {list.map((it) => (
        <a key={it.id || it.title} href={linkOf(kind, it)} target="_blank" rel="noopener noreferrer" tabIndex={copy ? -1 : undefined}>
          {isLatest(it.publishedAt) && <span className="gv-new">NEW</span>}
          {line(it)}
        </a>
      ))}
    </div>
  );
  return (
    <div className={`gv-tick ${tone}`}>
      <b>{label}</b>
      <div className="gv-tick-run">
        {list.length ? (
          <div className="gv-tick-track" style={{ animationDuration: `${Math.max(30, list.length * 9)}s` }}>
            {run(false)}
            {run(true)}
          </div>
        ) : (
          <span className="gv-tick-empty">{feed.loading ? "Loading…" : feed.error ? "Couldn't load the latest list." : empty}</span>
        )}
      </div>
    </div>
  );
}

function NoticeBoard({ id, kind, icon: Icon, title, empty, wide, feed }) {
  const { items, loading, error } = feed;
  return (
    <section className={`gv-board${wide ? " wide" : ""}`} id={id} aria-labelledby={`${id}-h`}>
      <header>
        <Icon className="h-4 w-4" />
        <h2 id={`${id}-h`}>{title}</h2>
      </header>
      {items.length ? (
        <ul>
          {items.map((it) => {
            const k = it.kind || kind; // "latest" mixes jobs and results
            return (
              <li key={it.id || it.title}>
                {kind === "latest" && <span className="gv-kind">{k === "results" ? "Result" : "Job"}</span>}
                <a href={linkOf(k, it)} target="_blank" rel="noopener noreferrer">
                  {it.title}
                  <ExternalLink className="h-3.5 w-3.5" />
                </a>
                {isLatest(it.publishedAt) && <span className="gv-new">NEW</span>}
                <small>{details(k, it).filter(Boolean).join(" · ")}</small>
              </li>
            );
          })}
        </ul>
      ) : (
        <div className="gv-empty">
          <b>{loading ? "Loading…" : error ? "Couldn't load this list" : "Nothing new right now"}</b>
          <span>{error ? error.message : empty}</span>
        </div>
      )}
    </section>
  );
}

// What Anobyt provides: icon, title, text, link.
const PROVIDE = [
  [Users, "Workshops for your institute", "Quant, reasoning, English, current affairs and interview practice, on site or online.", "#book-workshop"],
  [ClipboardCheck, "Mock tests", "Timed tests with scores, solutions and topic-wise progress.", "/tests"],
  [Timer, "Speed practice", "A quick maths round to test how fast you solve.", "#practice"],
  [BookOpen, "Mentorship", "Guidance from people who have cleared these exams.", "/mentors"],
  [CalendarDays, "A study plan", "A week-by-week plan up to your exam date, with every workshop.", "#book-workshop"],
];

// Workshop topics: id, title, text.
const TOPICS = [
  ["quant", "Quant shortcuts", "Percentages, ratios, speed maths and data interpretation."],
  ["reasoning", "Reasoning", "Puzzles, seating, coding-decoding and syllogisms."],
  ["english", "English", "Grammar, error spotting, vocabulary and comprehension."],
  ["ga", "General awareness", "Static GK and current affairs, the smart way."],
  ["computer", "Computer awareness", "Basics, MS Office and internet questions."],
  ["strategy", "Exam strategy", "Attempt order, time plan and avoiding negative marking."],
  ["mock", "Mock test day", "A full timed mock with section-wise analysis."],
  ["interview", "Interview practice", "Mock interviews with feedback."],
];
const topic = Object.fromEntries(TOPICS.map((t) => [t[0], t]));

// Exam groups: label, what decides it, topic ids.
const EXAMS = [
  ["SSC", "CGL, CHSL, MTS and GD: speed in quant and English decides the cut-off.", ["quant", "english", "reasoning", "mock"]],
  ["Banking", "IBPS, SBI and RBI: reasoning puzzles, data interpretation and computer awareness.", ["reasoning", "quant", "computer", "interview"]],
  ["Railways", "NTPC, Group D and ALP: maths, reasoning and general science in a tight time limit.", ["quant", "reasoning", "ga", "mock"]],
  ["UPSC / PSC", "Prelims, Mains and the interview: current affairs, strategy and personality.", ["ga", "strategy", "interview", "mock"]],
];

const FORMATS = [
  ["Single workshop", "3 to 4 hours", "One section for one batch."],
  ["Crash course", "3 to 7 days", "All sections, ending in a full mock test."],
  ["Exam-season programme", "8 to 16 weeks", "Weekly classes and regular mocks up to the exam."],
];

function ExamPicker() {
  const [active, setActive] = useState(0);
  const [name, text, ids] = EXAMS[active];
  return (
    <div className="panel gv-picker">
      <div className="seg" role="tablist" aria-label="Exam">
        {EXAMS.map(([n], i) => (
          <button key={n} type="button" role="tab" aria-selected={i === active} className={i === active ? "on" : ""} onClick={() => setActive(i)}>
            {n}
          </button>
        ))}
      </div>
      <p className="gv-picker-text">
        <b>{name}.</b> {text}
      </p>
      <ol className="gv-topics">
        {ids.map((id) => (
          <li key={id}>
            <b>{topic[id][1]}</b>
            <span>{topic[id][2]}</span>
          </li>
        ))}
      </ol>
    </div>
  );
}

const SPRINT_SECONDS = 30;
const rnd = (a, b) => a + Math.floor(Math.random() * (b - a + 1));

/** A random mental-maths question of the kind quant sections are full of. */
function question() {
  switch (rnd(0, 4)) {
    case 0: {
      const p = [10, 20, 25, 50, 15][rnd(0, 4)];
      const n = rnd(2, 20) * 20;
      return [`${p}% of ${n}`, (p * n) / 100];
    }
    case 1: {
      const n = rnd(11, 25);
      return [`${n}²`, n * n];
    }
    case 2: {
      const a = rnd(12, 49);
      const b = rnd(3, 9);
      return [`${a} × ${b}`, a * b];
    }
    case 3: {
      const b = rnd(3, 12);
      const q = rnd(6, 25);
      return [`${b * q} ÷ ${b}`, q];
    }
    default: {
      const a = rnd(120, 480);
      const b = rnd(35, 99);
      return [`${a} − ${b}`, a - b];
    }
  }
}

/** Speed maths: as many quick sums as possible in 30 seconds. */
function SpeedPractice() {
  const [phase, setPhase] = useState("ready"); // ready | play | over
  const [q, setQ] = useState(() => question());
  const [answer, setAnswer] = useState("");
  const [score, setScore] = useState(0);
  const [tried, setTried] = useState(0);
  const [best, setBest] = useState(0);
  const [time, setTime] = useState(SPRINT_SECONDS);
  const [flash, setFlash] = useState("");
  const input = useRef(null);

  useEffect(() => {
    if (phase !== "play") return undefined;
    const tick = setInterval(() => setTime((t) => t - 1), 1000);
    return () => clearInterval(tick);
  }, [phase]);

  useEffect(() => {
    if (phase === "play" && time <= 0) {
      setPhase("over");
      setBest((b) => Math.max(b, score));
    }
  }, [time, phase, score]);

  function start() {
    setScore(0);
    setTried(0);
    setTime(SPRINT_SECONDS);
    setQ(question());
    setAnswer("");
    setPhase("play");
    setTimeout(() => input.current?.focus(), 0);
  }

  function submit(e) {
    e.preventDefault();
    if (phase !== "play" || answer.trim() === "") return;
    const right = Number(answer) === q[1];
    if (right) setScore((s) => s + 1);
    setTried((t) => t + 1);
    setFlash(right ? "right" : "wrong");
    setTimeout(() => setFlash(""), 300);
    setQ(question());
    setAnswer("");
  }

  return (
    <div className="panel gv-practice">
      <div className="gv-stats">
        <div>
          <b>{score}</b>
          <span>correct</span>
        </div>
        <div>
          <b>{tried ? Math.round((score / tried) * 100) : 0}%</b>
          <span>accuracy</span>
        </div>
        <div>
          <b>{phase === "play" ? time : SPRINT_SECONDS}s</b>
          <span>time left</span>
        </div>
        <div>
          <b>{best}</b>
          <span>best</span>
        </div>
      </div>
      {phase === "play" ? (
        <form className={`gv-sum ${flash}`} onSubmit={submit}>
          <span>{q[0]} =</span>
          <input ref={input} className="inp" inputMode="numeric" value={answer} onChange={(e) => setAnswer(e.target.value.replace(/[^\d-]/g, ""))} aria-label="Your answer" autoComplete="off" />
          <button className="btn">Check</button>
        </form>
      ) : (
        <div className="gv-sum-idle">
          {phase === "over" && (
            <p role="status">
              You solved <b>{score}</b> in {SPRINT_SECONDS} seconds{tried ? `, with ${Math.round((score / tried) * 100)}% accuracy` : ""}.
            </p>
          )}
          <button type="button" className="btn" onClick={start}>
            {phase === "over" ? "Try again" : "Start the 30-second round"}
          </button>
        </div>
      )}
    </div>
  );
}

const BOOKING = {
  plain: true,
  kind: "govt",
  path: "/government-exams",
  formTitle: "Book a government exam workshop",
  waIntro: "Hi Anobyt! I'd like to book a government exam preparation workshop.",
  requestTitle: "Government exam workshop",
  orgWord: "Institute",
  org: { label: "College or institute", placeholder: "e.g. City Career Academy", error: "Enter the college or institute name." },
  rolePlaceholder: "Director, faculty, coordinator…",
  groups: { label: "Exams", items: GOVT_EXAMS.map(([cat]) => cat), prefix: "" },
  topics: TOPICS.map(([id, title]) => [id, "", "", title]),
  countLabel: "Approx. students",
  countWord: "Students",
  whenPlaceholder: "e.g. before SSC CGL in June",
  messagePlaceholder: "Exam dates, current batches, questions…",
};

/** Government exams: latest vacancies and results, and preparation with Anobyt. Also served at gov.anobyt.in. */
export default function GovtExams() {
  usePageSEO({
    title: "Government Jobs, Results & Exam Preparation | Anobyt",
    description:
      "Latest government vacancies and results, plus preparation for SSC, Banking, Railways, UPSC and state exams: workshops, mock tests and mentorship from Anobyt.",
    // Canonical stays on anobyt.in: the production Worker serves only static files, so
    // gov.anobyt.in/ returns the homepage HTML and can't carry this page's tags.
    path: "/government-exams",
  });
  const wa = buildAdminWaLink("Hi Anobyt! I'd like to know about government exam preparation.");
  const latest = useGovFeed("latest");
  const jobs = useGovFeed("jobs");
  const results = useGovFeed("results");
  const forms = openForms(jobs.items);
  const fresh = latest.items.length;
  // Nothing in the last 3 days: the hero shows the newest jobs and results instead (without NEW tags).
  const recent = [...jobs.items.map((it) => ({ ...it, kind: "jobs" })), ...results.items.map((it) => ({ ...it, kind: "results" }))]
    .sort((a, b) => (time(b.publishedAt) || 0) - (time(a.publishedAt) || 0))
    .slice(0, 12);
  const heroFeed = fresh || latest.loading ? latest : { items: recent, loading: jobs.loading || results.loading, error: latest.error };

  return (
    <div className="gv">
      <div className="gv-ticks" aria-label="Latest news">
        <Ticker label="Results" tone="res" kind="results" items={newestResults(results.items)} line={resultLine} feed={results} empty="Results will run here as soon as they are declared." />
        <Ticker label="Apply now" tone="app" kind="jobs" items={forms} line={formLine} feed={jobs} empty="Open application forms will run here with their last dates." />
      </div>

      <section className="gv-hero">
        <div className="wrap gv-hero-grid">
          <div>
            <span className="eyebrow">Sarkari jobs and results</span>
            <h1>Latest government jobs and results</h1>
            <p className="lead">New notifications and declared results from official sources, updated every night. Anything published in the last 3 days is marked <span className="gv-new">NEW</span>.</p>
            <div className="gv-stats three gv-hero-stats">
              <a href="#latest">
                <b>{latest.loading ? "…" : fresh}</b>
                <span>new in 3 days</span>
              </a>
              <a href="#vacancies">
                <b>{jobs.loading ? "…" : forms.length}</b>
                <span>forms open</span>
              </a>
              <a href="#results">
                <b>{results.loading ? "…" : results.items.length}</b>
                <span>recent results</span>
              </a>
            </div>
            <p className="gv-note">
              <Bell className="h-4 w-4" /> Always check the official notification before you apply.
            </p>
          </div>
          <NoticeBoard id="latest" kind="latest" icon={Bell} title={fresh || latest.loading ? "Latest updates" : "Recent updates"} feed={heroFeed} empty="New jobs and results from the last 3 days will appear here." />
        </div>
      </section>

      <section className="gv-sec">
        <div className="wrap">
          <div className="gv-boards">
            <NoticeBoard id="vacancies" kind="jobs" icon={Briefcase} title="Latest jobs" feed={jobs} empty="Government job notifications will be listed here as soon as they are published." />
            <NoticeBoard id="results" kind="results" icon={Award} title="Results" feed={results} empty="Exam results and merit lists will be listed here as soon as they are declared." />
          </div>
        </div>
      </section>

      <section className="gv-sec gv-alt">
        <div className="wrap">
          <div className="gv-head">
            <span className="eyebrow">Prepare with Anobyt</span>
            <h2>What we provide</h2>
          </div>
          <div className="gv-provide">
            {PROVIDE.map(([Icon, t, x, to]) => {
              const body = (
                <>
                  <Icon className="h-5 w-5" />
                  <b>{t}</b>
                  <span>{x}</span>
                  <em>
                    Open <ArrowRight className="h-3.5 w-3.5" />
                  </em>
                </>
              );
              return to.startsWith("#") ? (
                <a key={t} className="gv-card" href={to}>
                  {body}
                </a>
              ) : (
                <Link key={t} className="gv-card" to={to}>
                  {body}
                </Link>
              );
            })}
          </div>
        </div>
      </section>

      <section className="gv-sec">
        <div className="wrap gv-two">
          <div>
            <div className="gv-head">
              <span className="eyebrow">By exam</span>
              <h2>What to focus on</h2>
              <p>Pick your exam to see the sections our workshops cover first.</p>
            </div>
            <ExamPicker />
            <ul className="gv-formats">
              {FORMATS.map(([t, time, x]) => (
                <li key={t}>
                  <b>{t}</b> <small>{time}</small>
                  <span>{x}</span>
                </li>
              ))}
            </ul>
          </div>
          <div id="practice">
            <div className="gv-head">
              <span className="eyebrow">Practice</span>
              <h2>Speed maths in 30 seconds</h2>
              <p>Quant sections reward speed. Type each answer and press Enter.</p>
            </div>
            <SpeedPractice />
          </div>
        </div>
      </section>

      <section className="gv-sec gv-alt" id="book-workshop">
        <div className="wrap gv-two">
          <div>
            <div className="gv-head">
              <span className="eyebrow">Book a workshop</span>
              <h2>Bring exam preparation to your students</h2>
              <p>For colleges, coaching institutes and study groups. Share a few details and we'll call you within a day with a plan and a quote.</p>
            </div>
            <div className="gv-contact">
              <a className="btn ghost" href={wa} target="_blank" rel="noopener noreferrer">
                <WhatsAppIcon className="h-4 w-4" /> WhatsApp
              </a>
              <a className="btn ghost" href={buildMailLink("Government exam workshop")}>
                {CONTACT_EMAIL}
              </a>
            </div>
          </div>
          <WorkshopBooking b={BOOKING} />
        </div>
      </section>

      <section className="gv-sec">
        <div className="wrap" style={{ maxWidth: 860 }}>
          <div className="gv-head">
            <span className="eyebrow">FAQ</span>
            <h2>Questions institutes ask us</h2>
          </div>
          {GOVT_FAQ.map(([q, a]) => (
            <details key={q} className="faq-item">
              <summary>{q}</summary>
              <p>{a}</p>
            </details>
          ))}
        </div>
      </section>

      <section className="gv-top gv-end">
        <div className="wrap">
          <span className="eyebrow">Government exams</span>
          <h2>Latest government jobs, results and exam preparation</h2>
          <p className="lead">New vacancies and results in one place, and the preparation to clear them: workshops, mock tests and mentorship for SSC, Banking, Railways, UPSC and state exams.</p>
          <div className="row">
            <a className="btn" href="#vacancies">
              <Briefcase className="h-4 w-4" /> Latest vacancies
            </a>
            <a className="btn ghost" href="#book-workshop">
              Book a workshop
            </a>
          </div>
          <div className="gv-exams" aria-label="Exams covered">
            {GOVT_EXAMS.map(([cat]) => (
              <span key={cat}>{cat}</span>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
