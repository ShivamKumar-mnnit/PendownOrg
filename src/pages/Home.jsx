import { Link } from "react-router-dom";
import { ArrowRight, ClipboardCheck, Code2, Flame, Mic, SquareTerminal, Trophy } from "lucide-react";
import { TRACKS } from "../components/navMenu";
import { COMPANIES } from "../lib/companyPrep";
import { canBuy, itemsOf, money, useData } from "../lib/data";
import { setTrack } from "../lib/track";
import { useAccount } from "../lib/account";
import { usePageSEO } from "../lib/seo";

// The home page: one striking hero with the "Who are you?" chooser, the best of Anobyt,
// the plans, and one call to action. The hero text comes from GET /content/home (slug
// "hero") when the admin has set it.

const FALLBACK_HERO = {
  title: "Learn, prepare and grow with Anobyt",
  subtitle: "One platform for college students, school students, JEE aspirants and government exam aspirants.",
};

const BEST = [
  ["/problems", Code2, "Coding problems", "Write, run and submit against hidden tests. Every solve counts toward your streak.", "big"],
  ["/assessments", ClipboardCheck, "Assessments", "Timed assessments that build your contest rating.", ""],
  ["/book", Mic, "Mock interviews", "1:1 rounds with working professionals and honest feedback.", ""],
  ["/compiler", SquareTerminal, "Online compiler", "Five languages with a live terminal.", ""],
  ["/courses/tcs-codevita", Trophy, "TCS CodeVita", "Crash course, practice and previous-year questions.", ""],
];

export default function Home() {
  usePageSEO({
    // Same title and description as the prerendered page (scripts/prerender.mjs), which has ranking history.
    title: "Anobyt | Mock Interviews & Mentorship for College Students",
    description:
      "Anobyt helps college students crack placements: 1:1 mock interviews with industry mentors, coding practice, an online compiler, tests and hiring guides.",
    path: "/",
  });
  const home = useData("/content/home", undefined);
  const hero = itemsOf(home.data).find((b) => b.slug === "hero") || FALLBACK_HERO;
  const plans = useData("/plans");
  // The sign-up banner is for visitors only: hidden while the account loads and when signed in.
  const { user, loaded } = useAccount();

  return (
    <>
      <section className="hx">
        <div className="hx-glow" aria-hidden="true" />
        <div className="wrap">
          <span className="hx-pill rise">
            <Flame className="h-4 w-4" /> Practice daily. Track everything. Get there.
          </span>
          <h1 className="hx-title rise">{hero.title}</h1>
          {hero.subtitle && (
            <p className="hx-sub rise" style={{ animationDelay: ".1s" }}>
              {hero.subtitle}
            </p>
          )}
          <p className="hx-ask rise" style={{ animationDelay: ".18s" }}>
            Who are you?
          </p>
          <div className="hx-who rise" style={{ animationDelay: ".24s" }}>
            {TRACKS.map((t) =>
              t.soon ? (
                <span key={t.id} className="hx-card soon" aria-disabled="true">
                  <span className="hx-emoji" aria-hidden="true">{t.emoji}</span>
                  <b>{t.title}</b>
                  <em>Coming soon</em>
                </span>
              ) : (
                <Link key={t.id} to={t.to} className="hx-card" onClick={() => setTrack(t.id)}>
                  <span className="hx-emoji" aria-hidden="true">{t.emoji}</span>
                  <b>{t.title}</b>
                  <small>{t.desc}</small>
                  <ArrowRight className="hx-go h-4 w-4" />
                </Link>
              ),
            )}
          </div>
        </div>
        <div className="mq hx-mq" aria-label="Companies covered">
          <div>
            {COMPANIES.concat(COMPANIES).map((c, i) => (
              <span key={i}>{c.name}</span>
            ))}
          </div>
        </div>
      </section>

      <section className="sec">
        <div className="wrap">
          <div className="hx-head">
            <span className="eyebrow">The best of Anobyt</span>
            <h2>Everything you need, nothing you don't</h2>
          </div>
          <div className="bento">
            {BEST.map(([to, Icon, title, text, size]) => (
              <Link key={to} to={to} className={`bento-card ${size}`}>
                <span className="bento-ic">
                  <Icon className="h-6 w-6" />
                </span>
                <b>{title}</b>
                <span>{text}</span>
                <em>
                  Open <ArrowRight className="h-4 w-4" />
                </em>
                {size === "big" && (
                  <pre className="bento-code" aria-hidden="true">
                    {"def solve(nums):\n    seen = {}\n    for i, n in enumerate(nums):\n        ...\n\n✓ Accepted · 12/12 tests"}
                  </pre>
                )}
              </Link>
            ))}
          </div>
        </div>
      </section>

      {itemsOf(plans.data).length > 0 && (
        <section className="sec alt">
          <div className="wrap">
            <div className="hx-head">
              <span className="eyebrow">Plans</span>
              <h2>Start free. Grow with a plan.</h2>
            </div>
            <div className="hx-plans">
              {itemsOf(plans.data).map((p) => (
                <Link key={p.code} to="/pricing" className={`hx-plan${p.highlighted ? " hl" : ""}`}>
                  {p.highlighted && <span className="cmp-pop">Most popular</span>}
                  <b>{p.name}</b>
                  <small>{p.tagline}</small>
                  <span className="hx-price">{canBuy(p) ? money(p.effectivePrice, p.currency) : "Coming soon"}</span>
                  <small>
                    {p.durationMonths} month{p.durationMonths === 1 ? "" : "s"}
                  </small>
                </Link>
              ))}
            </div>
            <p style={{ textAlign: "center", marginTop: 20 }}>
              <Link className="btn ghost" to="/pricing">
                Compare every feature <ArrowRight className="h-4 w-4" />
              </Link>
            </p>
          </div>
        </section>
      )}

      {loaded && !user && (
      <section className="sec">
        <div className="wrap">
          <div className="hx-cta">
            <h2>Your next step takes a minute.</h2>
            <p>Create a free account, pick who you are and solve your first problem today.</p>
            <div className="row" style={{ justifyContent: "center" }}>
              <Link className="btn" to="/signup">
                Create a free account
              </Link>
              <Link className="btn ghost" to="/prepare">
                Explore Prepare
              </Link>
            </div>
          </div>
        </div>
      </section>
      )}
    </>
  );
}
