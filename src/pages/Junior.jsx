import { useEffect, useRef, useState } from "react";
import { ArrowRight } from "lucide-react";
import { Stars, WorkshopPage } from "../components/WorkshopKit";
import { C, scrollToForm, tint } from "../lib/workshopKit";

// Class bands in the hero, shown as game levels.
const LEVELS = [
  ["🌱", "Level 1", "Classes 6 to 8", "Play, build and get curious", "Block coding, games and puzzles that turn screen time into making things.", ["blocks", "games", "safety", "puzzles"], 1, C.green],
  ["⚡", "Level 2", "Classes 9 and 10", "Write real code for the first time", "Python basics, a first website and a hands-on look at how AI tools work.", ["python", "web", "ai", "safety"], 2, C.blue],
  ["🚀", "Level 3", "Classes 11 and 12", "Build projects and plan a career", "Python and AI projects, plus honest guidance on tech careers and college choices.", ["ai", "python", "web", "careers"], 3, C.purple],
];

// Workshop catalogue: id, emoji, colour, title, classes, what students do.
const WORKSHOPS = [
  ["blocks", "🧱", C.orange, "Coding with blocks", "Classes 6 to 8", "Drag and drop code to make animations and mini games. Loops, conditions and events, no typing needed."],
  ["games", "🎮", C.pink, "Design your own game", "Classes 6 to 9", "From idea to playable game in one session. Plan the rules, characters and scoring, then swap games with friends."],
  ["python", "🐍", C.green, "Python from zero", "Classes 8 to 12", "Variables, loops and functions through small programs: a quiz, a calculator, a password checker."],
  ["web", "🌐", C.blue, "Build your first website", "Classes 8 to 12", "HTML and CSS by hand. Every student leaves with a personal page they designed themselves."],
  ["ai", "🤖", C.purple, "AI and ChatGPT, explained", "Classes 8 to 12", "How AI tools learn, where they go wrong, and how to use them for study without copying."],
  ["safety", "🛡️", C.teal, "Cyber safety and digital smarts", "Classes 6 to 12", "Strong passwords, scams, privacy and kind behaviour online, with real examples students recognise."],
  ["puzzles", "🧩", C.yellow, "Logic, puzzles and Olympiad prep", "Classes 6 to 10", "Pattern and reasoning puzzles that build computational thinking, with practice for school Olympiads."],
  ["careers", "🎓", C.red, "Tech careers and college guidance", "Classes 10 to 12", "What engineers, data scientists and designers really do, and how stream and college choices lead there."],
];

const FORMATS = [
  ["⏱️", "Single workshop", "2 to 3 hours", "One topic for one class or section. A great first event for a school.", 1, C.green],
  ["🎉", "Tech day or bootcamp", "1 to 2 days", "Several workshops back to back, with a showcase or quiz at the end.", 2, C.orange],
  ["🏆", "Term-long coding club", "4 to 12 weeks", "Weekly sessions that build towards a project each student presents.", 3, C.purple],
];

const GETS = [
  ["🏅", "Certificates for every student", "A participation certificate with the student's name, workshop and school.", C.yellow],
  ["📒", "Worksheets and practice", "Take-home activities so the learning carries on after the session.", C.blue],
  ["🧑‍🏫", "Teacher resources", "Slides and notes your computer teachers can reuse in class.", C.green],
  ["🎤", "A quiz or showcase", "Students present what they built and the top performers are celebrated.", C.pink],
];

const STEPS = [
  ["📨", "Send a request", "Tell us your school, classes and the topics you like."],
  ["📞", "Plan it together", "We call you within a day to fix the format, dates and student count."],
  ["🛠️", "Workshop day", "Our trainers run the session in your lab, classroom or online."],
  ["🎁", "Follow-up", "Certificates, worksheets and a short report on how it went."],
];

const FAQ = [
  ["How much does a workshop cost?", "It depends on the format, the number of students and whether it's on campus or online. Send a request and we'll share a clear quote, usually within a day."],
  ["What does the school need to arrange?", "A computer lab or a room with a projector works best. For block coding and AI sessions, one device for every two students is enough. We can also run sessions without a lab."],
  ["Do you come to our school?", "Yes, we run workshops on campus and online. Tell us your city in the form and we'll confirm what works."],
  ["Is it only for students who already code?", "No. Every workshop starts from zero and is pitched for the class level, so complete beginners can follow along."],
  ["Can a workshop fit inside the school timetable?", "Yes. Single workshops fit into two or three periods, and coding clubs can run in a weekly activity slot."],
];

const STICKERS = [
  ["🚀", "6%", "30%"],
  ["⭐", "4%", "46%"],
  ["🤖", "78%", "88%"],
  ["🎮", "62%", "4%"],
  ["🧩", "88%", "40%"],
  ["💡", "30%", "92%"],
];

const CLASSES = ["6", "7", "8", "9", "10", "11", "12"];
const GAME_SECONDS = 20;
const byId = Object.fromEntries(WORKSHOPS.map((w) => [w[0], w]));

/** Hero card: choose a level (class band) to see the workshops "unlocked" for it. */
function LevelPicker() {
  const [active, setActive] = useState(0);
  const [emoji, level, label, headline, text, ids, stars, color] = LEVELS[active];
  return (
    <div className="jr-game-card" style={tint(color)}>
      <div className="jr-game-top">
        <span>🕹️ Choose your level</span>
        <Stars n={stars} />
      </div>
      <div className="jr-levels" role="tablist">
        {LEVELS.map(([e, l, cls, , , , , c], i) => (
          <button key={l} type="button" role="tab" aria-selected={i === active} className={i === active ? "on" : ""} style={tint(c)} onClick={() => setActive(i)}>
            <span className="e">{e}</span>
            <b>{l}</b>
            <small>{cls.replace("Classes ", "Class ")}</small>
          </button>
        ))}
      </div>
      <div className="jr-quest sw" key={active}>
        <small>
          {emoji} {level} · {label}
        </small>
        <h3>{headline}</h3>
        <p>{text}</p>
        <div className="jr-xp" aria-hidden="true">
          <i style={{ width: `${(stars / 3) * 100}%` }} />
        </div>
        <ul>
          {ids.map((id) => {
            const [, e, c, title] = byId[id];
            return (
              <li key={id} style={tint(c)}>
                <span className="e">{e}</span>
                {title}
                <span className="unlock">Unlocked</span>
              </li>
            );
          })}
        </ul>
      </div>
      <button type="button" className="jr-btn jr-wide" onClick={scrollToForm}>
        Book {level} for your school <ArrowRight className="h-4 w-4" />
      </button>
    </div>
  );
}

/** "Bug hunt": tap the bugs before they hide. A taste of the fun inside the workshops. */
function BugHunt() {
  const [phase, setPhase] = useState("ready"); // ready | play | over
  const [score, setScore] = useState(0);
  const [best, setBest] = useState(0);
  const [time, setTime] = useState(GAME_SECONDS);
  const [bug, setBug] = useState(-1);
  const [pop, setPop] = useState(-1);
  const hopper = useRef(null);

  useEffect(() => {
    if (phase !== "play") return undefined;
    const tick = setInterval(() => setTime((t) => t - 1), 1000);
    const hop = () => {
      setBug((b) => {
        let n = Math.floor(Math.random() * 9);
        if (n === b) n = (n + 1) % 9;
        return n;
      });
      hopper.current = setTimeout(hop, 650 + Math.random() * 350);
    };
    hop();
    return () => {
      clearInterval(tick);
      clearTimeout(hopper.current);
    };
  }, [phase]);

  useEffect(() => {
    if (phase === "play" && time <= 0) {
      setPhase("over");
      setBug(-1);
      setBest((b) => Math.max(b, score));
    }
  }, [time, phase, score]);

  function start() {
    setScore(0);
    setTime(GAME_SECONDS);
    setPhase("play");
  }

  function whack(i) {
    if (phase !== "play" || i !== bug) return;
    setScore((s) => s + 1);
    setPop(i);
    setBug(-1);
    setTimeout(() => setPop(-1), 300);
  }

  return (
    <div className="jr-bughunt">
      <div className="jr-bh-info">
        <span className="jr-sticker-badge" style={tint(C.green)}>
          🐞 Mini game
        </span>
        <h2>Bug hunt!</h2>
        <p>Programmers spend their day squashing bugs. How many can you catch in {GAME_SECONDS} seconds? Tap a bug when it pops up.</p>
        <div className="jr-bh-stats">
          <div>
            <b>{score}</b>
            <span>bugs caught</span>
          </div>
          <div>
            <b>{phase === "play" ? time : GAME_SECONDS}s</b>
            <span>time left</span>
          </div>
          <div>
            <b>{best}</b>
            <span>best score</span>
          </div>
        </div>
        {phase === "over" && (
          <p className="jr-bh-result" role="status">
            {score >= 15 ? "🏆 Bug-hunting legend!" : score >= 8 ? "🎉 Great reflexes, junior developer!" : "😄 Nice try! Have another go."} You caught {score} bug{score === 1 ? "" : "s"}.
          </p>
        )}
        <div className="row">
          {phase !== "play" && (
            <button type="button" className="jr-btn" style={tint(C.green)} onClick={start}>
              {phase === "over" ? "Play again" : "Start the game"} ▶
            </button>
          )}
          {phase === "over" && (
            <button type="button" className="jr-btn ghost" onClick={scrollToForm}>
              Bring the fun to your school
            </button>
          )}
        </div>
      </div>
      <div className="jr-bh-board" aria-label="Bug hunt board">
        {Array.from({ length: 9 }, (_, i) => (
          <button
            key={i}
            type="button"
            className={`jr-hole${bug === i ? " up" : ""}${pop === i ? " pop" : ""}`}
            onClick={() => whack(i)}
            aria-label={bug === i ? "Bug! Tap it" : "Empty"}
            disabled={phase !== "play"}
          >
            <span className="bug">🐞</span>
            <span className="boom">+1</span>
          </button>
        ))}
        {phase === "ready" && (
          <button type="button" className="jr-bh-overlay" onClick={start}>
            <span>▶</span>
            Tap to play
          </button>
        )}
      </div>
    </div>
  );
}

const PAGE = {
  seo: {
    title: "Anobyt Junior | Coding & AI Workshops for Schools (Classes 6 to 12)",
    description:
      "Anobyt Junior runs fun, hands-on coding, AI, game design, web design and cyber safety workshops for schools, for classes 6 to 12. On campus or online, with certificates for every student. Book a workshop.",
    path: "/junior",
  },
  waHello: "Hi Anobyt! I'd like to know about Anobyt Junior workshops for our school.",
  mailSubject: "Anobyt Junior workshop",
  stickers: STICKERS,
  strip: ["print(\"Hello, school!\") 👋", "🧱 Block coding", "if score > 10: 🎉", "🌐 My first website", "🤖 AI basics", "🛡️ Cyber safety", "for i in range(5): ⭐", "🎮 Game design", "🧩 Logic puzzles", "🎓 Career talks"],
  hero: {
    badge: "✨ Anobyt Junior · For schools",
    title: (
      <>
        Tech workshops that make kids <span className="jr-pop">want</span> to <span className="jr-squiggle">build!</span>
      </>
    ),
    lead: "Games, robots, websites and AI for classes 6 to 12. Hands-on workshops in your school or online, where every student builds something of their own and leaves wanting more.",
    chips: [
      ["👶 No coding experience needed", C.green],
      [`🧪 ${WORKSHOPS.length} workshop topics`, C.blue],
      ["🏅 Certificate for every student", C.pink],
    ],
  },
  workshops: { title: "Pick a topic, we make it fun for every class", text: "Every workshop is hands-on and starts from zero. We tune the depth and examples to the class level.", items: WORKSHOPS },
  formats: {
    title: "Level up from one afternoon to a whole term",
    text: "Start with a single workshop and grow it into a club when students ask for more.",
    items: FORMATS,
    chips: [
      ["🏫 On campus in your lab or classroom", C.green],
      ["💻 Online, live and interactive", C.blue],
      ["👥 One section or the whole school", C.purple],
    ],
  },
  why: {
    eyebrow: "Why schools choose us",
    title: "More than a guest lecture",
    text: "Students learn by making things, and your school gets material to build on after we leave.",
    ticks: ["Supports the coding and computational thinking focus of NEP 2020", "Trainers from the team behind Anobyt's college coding platform", "Clear quote up front, no hidden costs"],
    gets: GETS,
  },
  steps: { title: "Your school's journey in four steps", items: STEPS },
  book: { title: "Bring Anobyt Junior to your school", tip: "Not sure what to pick? Choose \"Not sure yet\" and we'll suggest a workshop for your classes." },
  booking: {
    kind: "school",
    path: "/junior",
    formTitle: "Book your school's tech adventure",
    waIntro: "Hi Anobyt! I'd like to book an Anobyt Junior workshop.",
    requestTitle: "School workshop",
    orgWord: "School",
    org: { label: "School name", placeholder: "e.g. Delhi Public School", error: "Enter the school name." },
    rolePlaceholder: "Principal, teacher, coordinator…",
    groups: { label: "Classes", items: CLASSES, prefix: "Class " },
    topics: WORKSHOPS,
    countLabel: "Approx. students",
    countWord: "Students",
    whenPlaceholder: "e.g. December, after exams",
    messagePlaceholder: "Lab setup, event plans, questions…",
  },
  faq: { title: "Questions schools ask us", items: FAQ },
  cta: { stickers: ["🚀", "⭐", "🎮", "🤖"], title: "Give your students their first taste of tech", text: "One workshop is often all it takes to spark an interest that lasts a lifetime." },
};

/** Anobyt Junior: coding, AI and tech workshops for schools, classes 6 to 12. */
export default function Junior() {
  return <WorkshopPage p={PAGE} picker={<LevelPicker />} game={<BugHunt />} />;
}
