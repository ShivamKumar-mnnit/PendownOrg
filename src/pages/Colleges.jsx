import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, BarChart3, BookOpen, Brain, Building2, Calculator, Check, ClipboardCheck, Code2, FileText, GitBranch, Globe, Mic, SquareTerminal, Trophy, Users } from "lucide-react";
import { Head } from "../components/ui";
import WhatsAppIcon from "../components/WhatsAppIcon";
import { WorkshopBooking } from "../components/WorkshopKit";
import { CONTACT_EMAIL, buildAdminWaLink, buildMailLink } from "../lib/whatsapp";
import { COMPANIES } from "../lib/companyPrep";
import { usePageSEO } from "../lib/seo";

// College page, in the design of the earlier anobyt.in home page: hero with the placement
// pipeline, what Anobyt offers, workshops, a path by year, a quick quiz, booking and FAQ.

const PIPELINE = [
  ["Aptitude test", "Most IT services drives start here: quant, reasoning and verbal sections, often with a cut-off for each section.", "Percentages, Number series, Reading comprehension"],
  ["Coding round", "Timed problems decide the shortlist, especially at product companies and higher-tier roles.", "Arrays, Strings, Recursion"],
  ["Technical interview", "Interviewers usually start with your resume and projects, then move to core subjects.", "Projects, DBMS, OS, OOP"],
  ["HR interview", "Communication, motivation and joining details settle the final decision.", "Introduction, Strengths, Relocation"],
  ["Offer", "Documents, joining date and pre-joining training come next.", "Offer letter, Verification, Onboarding"],
];

// What students can use on Anobyt: link, icon, title, text, tag.
const PLATFORM = [
  ["/problems", Code2, "Coding problems", "Solve in the browser, run with your own input and submit against hidden tests.", "Practice"],
  ["/tests", ClipboardCheck, "Mock tests", "Timed tests with scores, solutions and progress by topic.", "Practice"],
  ["/compiler", SquareTerminal, "Online compiler", "Python, Java, C, C++ and JavaScript with input and clear errors.", "Free"],
  ["/courses", BookOpen, "Courses", "Structured learning tracks, including the TCS CodeVita crash course.", "Learn"],
  ["/companies", Building2, "Company guides", "Hiring rounds, topics and tips for the companies that visit campus.", "Free"],
  ["/book", Mic, "Mock interviews", "1:1 rounds with working professionals and honest feedback.", "Mentors"],
];

// Workshop catalogue: id, icon, title, who it suits, what students do.
const WORKSHOPS = [
  ["dsa", Brain, "DSA bootcamp", "2nd to 4th year", "Arrays to graphs with the patterns interviewers actually ask. Students solve problems live in every session."],
  ["aptitude", Calculator, "Placement aptitude", "3rd and 4th year", "Quant, logical reasoning and verbal shortcuts for the online tests most companies start with."],
  ["mock", Mic, "Mock interview drive", "3rd and 4th year", "1:1 technical and HR mock interviews with working professionals, with feedback for every student."],
  ["resume", FileText, "Resume and LinkedIn clinic", "All years", "Students rewrite their resume and profile on the spot, with a review of what recruiters skip."],
  ["web", Globe, "Full-stack web in a day", "1st to 3rd year", "Build and deploy a working web app: HTML, CSS, JavaScript and a simple backend."],
  ["ai", Code2, "AI and ML hands-on", "2nd to 4th year", "Train a first model, use AI tools responsibly and see how ML projects are built for a resume."],
  ["git", GitBranch, "Git, GitHub and open source", "1st and 2nd year", "Version control the way teams use it, and a first open-source contribution by the end."],
  ["cp", Trophy, "Coding contests and CodeVita prep", "All years", "Contest strategy, time management and practice rounds in the style of TCS CodeVita."],
];
const byId = Object.fromEntries(WORKSHOPS.map((w) => [w[0], w]));

// Years: label, title, workshop ids.
const YEARS = [
  ["1st Year", "Start strong", ["git", "web", "resume", "cp"]],
  ["2nd Year", "Build real skills", ["dsa", "web", "ai", "git"]],
  ["3rd Year", "Internship season", ["dsa", "aptitude", "resume", "mock"]],
  ["4th Year", "Placement ready", ["aptitude", "mock", "dsa", "cp"]],
];

const FEATURES = [
  ["🧑‍💻", "Trainers from industry", "Working engineers who take interviews themselves."],
  ["🎯", "Built around real rounds", "Aptitude, coding, technical and HR, the way companies run them."],
  ["🎤", "Mock interviews", "1:1 rounds with structured feedback for every student."],
  ["📒", "Practice sets", "Problems and aptitude sheets so practice continues after the session."],
  ["📊", "Report for the placement cell", "Attendance and where the batch stands."],
  ["🏫", "On campus or online", "In your lab or seminar hall, or live online."],
  ["🗓️", "Fits your calendar", "Planned backwards from the date companies start visiting."],
  ["💬", "Clear quote up front", "No hidden costs. We share the plan before you decide."],
];

const FORMATS = [
  ["Single workshop", "3 to 4 hours", "One topic for one batch or branch. A quick win before a placement drive."],
  ["Placement bootcamp", "2 to 5 days", "Aptitude, DSA, resume and mock interviews back to back, ending in a mock drive."],
  ["Semester programme", "8 to 16 weeks", "Weekly sessions with practice in between, aligned to your placement calendar."],
];

const FAQ = [
  ["How much does a workshop cost?", "It depends on the format, the number of students and whether it's on campus or online. Send a request and we'll share a clear quote, usually within a day."],
  ["Who usually books these?", "Training and placement officers, heads of department and student tech clubs. Anyone can send the request; we'll confirm the details with you."],
  ["Can you run it for one branch only?", "Yes. A session can be for one section, one branch or the whole final year."],
  ["Do you come to our campus?", "Yes, we run workshops on campus and online. Tell us your city in the form and we'll confirm what works."],
  ["Can it fit our placement calendar?", "Yes. Tell us when companies start visiting and we'll plan the sessions backwards from that date."],
];

const EXPLORE = [
  ["/problems", "Coding problems", "Solve and submit in the browser"],
  ["/tests", "Mock tests", "Timed tests with solutions"],
  ["/compiler", "Online compiler", "Run code in your browser"],
  ["/companies", "Companies", "Typical hiring rounds"],
  ["/mentors", "Mentors", "Who you will be matched with"],
  ["/placement", "Placement guide", "Stages, resume and HR prep"],
  ["/pricing", "Plans and pricing", "Compare what each plan includes"],
  ["/about", "About Anobyt", "Who we are and how to contact us"],
];

const reducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Counts up from 0 to `to` once, easing out. */
function CountUp({ to }) {
  const [n, setN] = useState(() => (reducedMotion() ? to : 0));
  useEffect(() => {
    if (reducedMotion()) return undefined;
    let raf;
    let t0 = null;
    const step = (t) => {
      t0 = t0 ?? t;
      const p = Math.min((t - t0) / 1200, 1);
      setN(Math.round(to * (1 - Math.pow(1 - p, 3))));
      if (p < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [to]);
  return <b>{n}</b>;
}

/** The interactive "placement pipeline" card in the hero; auto-advances. */
function Pipeline() {
  const [active, setActive] = useState(0);
  const timer = useRef(null);

  useEffect(() => {
    if (reducedMotion()) return undefined;
    timer.current = setInterval(() => setActive((i) => (i + 1) % PIPELINE.length), 3600);
    return () => clearInterval(timer.current);
  }, []);

  const [title, text, topics] = PIPELINE[active];

  return (
    <div className="panel pipe">
      <div className="top">
        <span>Your placement pipeline</span>
        <span>Typical campus drive</span>
      </div>
      <ol className="pl">
        {PIPELINE.map(([name], i) => (
          <li key={name} className={i === active ? "on" : i < active ? "done" : ""} onClick={() => setActive(i)}>
            <i />
            <span>{name}</span>
          </li>
        ))}
      </ol>
      <div className="pinfo sw" key={active}>
        <p className="pinfo-h">{title}</p>
        <p>{text}</p>
        <div className="row">
          {topics.split(", ").map((t) => (
            <span className="chip" key={t}>
              {t}
            </span>
          ))}
        </div>
      </div>
      <div className="stats">
        <div>
          <CountUp to={WORKSHOPS.length} />
          <span>workshop topics</span>
        </div>
        <div>
          <CountUp to={4} />
          <span>academic years</span>
        </div>
        <div>
          <CountUp to={3} />
          <span>formats</span>
        </div>
      </div>
    </div>
  );
}

// "How fast is this code?": snippet, answer.
const ROUNDS = [
  ["for (i = 0; i < n; i++)\n  sum += a[i];", "O(n)"],
  ["return a[0];", "O(1)"],
  ["while (lo <= hi) {\n  mid = (lo + hi) / 2;\n  // drop one half\n}", "O(log n)"],
  ["for (i = 0; i < n; i++)\n  for (j = 0; j < n; j++)\n    count++;", "O(n²)"],
  ["sort(a);  // merge sort", "O(n log n)"],
  ["for (i = 1; i < n; i *= 2)\n  steps++;", "O(log n)"],
  ["for (i = 0; i < n; i++)\n  for (j = i; j < n; j++)\n    pairs++;", "O(n²)"],
  ["map.get(key);  // hash map", "O(1)"],
];
const OPTIONS = ["O(1)", "O(log n)", "O(n)", "O(n log n)", "O(n²)"];

/** Guess the time complexity of each snippet. A taste of the DSA bootcamp. */
function BigOQuiz() {
  const [i, setI] = useState(-1); // -1: not started; ROUNDS.length: finished
  const [score, setScore] = useState(0);
  const [best, setBest] = useState(0);
  const [picked, setPicked] = useState(null);
  const playing = i >= 0 && i < ROUNDS.length;
  const done = i === ROUNDS.length;

  function start() {
    setScore(0);
    setPicked(null);
    setI(0);
  }

  function pick(o) {
    if (!playing || picked) return;
    const next = score + (o === ROUNDS[i][1] ? 1 : 0);
    setPicked(o);
    setScore(next);
    setTimeout(() => {
      setPicked(null);
      setI((x) => x + 1);
      if (i + 1 === ROUNDS.length) setBest((b) => Math.max(b, next));
    }, 900);
  }

  return (
    <div className="panel gv-practice">
      <div className="gv-stats three">
        <div>
          <b>{score}</b>
          <span>correct</span>
        </div>
        <div>
          <b>
            {playing ? i + 1 : done ? ROUNDS.length : 0}/{ROUNDS.length}
          </b>
          <span>question</span>
        </div>
        <div>
          <b>{best}</b>
          <span>best</span>
        </div>
      </div>
      {playing ? (
        <div aria-live="polite">
          <pre className="pl-code">{ROUNDS[i][0]}</pre>
          <div className="pl-opts">
            {OPTIONS.map((o) => {
              const state = !picked ? "" : o === ROUNDS[i][1] ? " right" : o === picked ? " wrong" : "";
              return (
                <button key={o} type="button" className={`chip${state}`} onClick={() => pick(o)} disabled={!!picked}>
                  {o}
                </button>
              );
            })}
          </div>
        </div>
      ) : (
        <div className="gv-sum-idle">
          {done && (
            <p role="status">
              You got <b>{score}</b> of {ROUNDS.length} right.
            </p>
          )}
          <button type="button" className="btn" onClick={start}>
            {done ? "Try again" : `Start the ${ROUNDS.length}-question quiz`}
          </button>
        </div>
      )}
    </div>
  );
}

const BOOKING = {
  plain: true,
  kind: "college",
  path: "/colleges",
  formTitle: "Book a workshop for your college",
  waIntro: "Hi Anobyt! I'd like to book a workshop for our college.",
  requestTitle: "College workshop",
  orgWord: "College",
  org: { label: "College name", placeholder: "e.g. United College of Engineering", error: "Enter the college name." },
  rolePlaceholder: "TPO, HOD, faculty, club lead…",
  groups: { label: "Students from", items: ["1st year", "2nd year", "3rd year", "4th year", "MCA / M.Tech"], prefix: "" },
  topics: WORKSHOPS.map(([id, , title]) => [id, "", "", title]),
  countLabel: "Approx. students",
  countWord: "Students",
  whenPlaceholder: "e.g. before placements in August",
  messagePlaceholder: "Branches, lab setup, placement dates, questions…",
};

/** College students and colleges: placement preparation on Anobyt, and workshops booked by the college. */
export default function Colleges() {
  usePageSEO({
    title: "Placement Preparation & Workshops for Colleges | Anobyt",
    description:
      "Placement preparation for college students and workshops for colleges: coding problems, mock tests, DSA bootcamps, aptitude, mock interview drives and resume clinics. On campus or online.",
    path: "/colleges",
  });
  const wa = buildAdminWaLink("Hi Anobyt! I'd like to know about workshops for our college.");

  return (
    <>
      <section className="hero">
        <div className="wrap grid">
          <div>
            <span className="eyebrow rise">Coding practice · Mock tests · Workshops · Mock interviews</span>
            <h1 className="rise">
              Get your campus <em>placement</em> ready.
            </h1>
            <p className="lead rise" style={{ animationDelay: ".12s" }}>
              Coding problems and mock tests for students, and hands-on workshops for colleges: DSA, aptitude, mock interviews and resumes, run by working engineers on your campus or online.
            </p>
            <div className="row rise" style={{ animationDelay: ".24s" }}>
              <a className="btn" href="#book-workshop">
                Book a workshop
              </a>
              <Link className="btn ghost" to="/problems">
                Start practising
              </Link>
            </div>
            <ul className="hero-facts rise" style={{ animationDelay: ".36s" }}>
              <li>
                <Check className="h-4 w-4" /> {WORKSHOPS.length} workshop topics for 1st to 4th year
              </li>
              <li>
                <Check className="h-4 w-4" /> Planned around your placement calendar
              </li>
              <li>
                <Check className="h-4 w-4" /> Mock interviews with working professionals
              </li>
            </ul>
          </div>
          <Pipeline />
        </div>
        <div>
          <div className="mq" aria-label="Companies covered">
            <div>
              {COMPANIES.concat(COMPANIES).map((c, i) => (
                <span key={i}>{c.name}</span>
              ))}
            </div>
          </div>
        </div>
      </section>

      <section className="sec alt">
        <div className="wrap">
          <div className="split-head">
            <Head eyebrow="What Anobyt offers" title="One place to learn, code and get tested">
              Coding problems, mock tests, courses and mock interviews, all connected to your account.
            </Head>
            <Link className="btn ghost" to="/pricing">
              See plans
            </Link>
          </div>
          <div className="plat">
            {PLATFORM.map(([to, Icon, title, text, tag]) => (
              <Link key={to} to={to} className="plat-card">
                <span className="ic">
                  <Icon className="h-5 w-5" />
                </span>
                <span>
                  <b>{title}</b>
                  <span>{text}</span>
                </span>
                {tag && <em>{tag}</em>}
              </Link>
            ))}
          </div>
        </div>
      </section>

      <section className="sec">
        <div className="wrap">
          <div className="split-head">
            <Head eyebrow="Workshops for colleges" title="Hands-on sessions that count for every year">
              We tune the depth to the year and branch of your students. On campus or online, for one branch or the whole batch.
            </Head>
            <a className="btn ghost" href="#book-workshop">
              Request a topic
            </a>
          </div>
          <div className="plat">
            {WORKSHOPS.map(([id, Icon, title, who, text]) => (
              <a key={id} href="#book-workshop" className="plat-card">
                <span className="ic">
                  <Icon className="h-5 w-5" />
                </span>
                <span>
                  <b>{title}</b>
                  <span>{text}</span>
                </span>
                <em>{who}</em>
              </a>
            ))}
          </div>
        </div>
      </section>

      <section className="sec alt">
        <div className="wrap">
          <Head eyebrow="By year" title="A clear path from first year to placement">
            The workshops that matter most in each year of college.
          </Head>
          <div className="yrs">
            {YEARS.map(([year, title, ids]) => (
              <a key={year} href="#book-workshop">
                <small>{year}</small>
                <h3>{title}</h3>
                <ul>
                  {ids.map((id) => (
                    <li key={id}>{byId[id][2]}</li>
                  ))}
                </ul>
                <span className="yrs-go">
                  Book for {year.toLowerCase()} <ArrowRight className="h-4 w-4" />
                </span>
              </a>
            ))}
          </div>
        </div>
      </section>

      <section className="sec">
        <div className="wrap split">
          <div>
            <Head eyebrow="Why colleges choose us" title="Practice, not just a talk">
              Students solve, build and get interviewed in the session, and the placement cell sees where the batch stands.
            </Head>
            <ul className="gv-formats">
              {FORMATS.map(([t, time, x]) => (
                <li key={t}>
                  <b>{t}</b> <small>{time}</small>
                  <span>{x}</span>
                </li>
              ))}
            </ul>
          </div>
          <div className="feat-grid">
            {FEATURES.map(([icon, title, text]) => (
              <div key={title}>
                <span className="fi">{icon}</span>
                <h3>{title}</h3>
                <p>{text}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="sec alt">
        <div className="wrap split">
          <div>
            <Head eyebrow="Try it" title="How fast is this code?">
              Interviewers love asking about time complexity. Read each snippet and pick the answer. This is the kind of thing the DSA bootcamp makes second nature.
            </Head>
            <div className="row">
              <Link className="btn ghost" to="/problems">
                Practise coding problems
              </Link>
              <Link className="btn ghost" to="/tests">
                Take a mock test
              </Link>
            </div>
          </div>
          <BigOQuiz />
        </div>
      </section>

      <section className="sec">
        <div className="wrap">
          <Head eyebrow="How it works" title="From request to workshop in four steps">
            Send a request in a minute, and we take it from there.
          </Head>
          <div className="steps">
            <div>
              <h3>Send a request</h3>
              <p>Tell us your college, batches and the topics you need.</p>
            </div>
            <div>
              <h3>Plan it together</h3>
              <p>We call you within a day to fix the format, dates and student count.</p>
            </div>
            <div>
              <h3>Workshop day</h3>
              <p>Our trainers run the sessions on campus or online.</p>
            </div>
            <div>
              <h3>Follow-up</h3>
              <p>Practice sets and a short report on how the batch did.</p>
            </div>
          </div>
        </div>
      </section>

      <section className="sec alt" id="book-workshop">
        <div className="wrap split">
          <div>
            <Head eyebrow="Book a workshop" title="Bring Anobyt to your campus">
              Share a few details and we'll call you within a day with a plan and a quote. Not sure what to pick? Choose "Not sure yet" and we'll suggest a plan for your batches.
            </Head>
            <div className="row">
              <a className="btn ghost" href={wa} target="_blank" rel="noopener noreferrer">
                <WhatsAppIcon className="h-4 w-4" /> WhatsApp
              </a>
              <a className="btn ghost" href={buildMailLink("College workshop")}>
                {CONTACT_EMAIL}
              </a>
            </div>
            <ul className="hero-facts" style={{ marginTop: 20 }}>
              <li>
                <Users className="h-4 w-4" /> For TPOs, HODs, faculty and student clubs
              </li>
              <li>
                <BarChart3 className="h-4 w-4" /> A report for the placement cell after every programme
              </li>
            </ul>
          </div>
          <WorkshopBooking b={BOOKING} />
        </div>
      </section>

      <section className="sec">
        <div className="wrap">
          <section className="home-faq" style={{ marginTop: 0 }}>
            <Head title="Questions colleges ask us" />
            {FAQ.map(([q, a]) => (
              <details className="faq-item" key={q}>
                <summary>
                  <h3>{q}</h3>
                </summary>
                <p>{a}</p>
              </details>
            ))}
          </section>

          <Head title="Explore more" style={{ marginTop: 72 }} />
          <div className="more">
            {EXPLORE.map(([to, title, text]) => (
              <Link key={to} to={to}>
                <b>{title}</b>
                <span>{text}</span>
              </Link>
            ))}
          </div>
        </div>
      </section>
    </>
  );
}
