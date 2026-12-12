import { useEffect, useRef, useState } from "react";
import { Link, Navigate, useNavigate, useSearchParams } from "react-router-dom";
import { AlertCircle, BadgeCheck, ClipboardCheck, GraduationCap, Landmark, Loader2, School, Users, Video } from "lucide-react";
import ThemeToggle from "../components/ThemeToggle";
import { AuthFlow, takeNext } from "../components/AuthForms";
import { exchangeOAuthCode, refreshAccount, useAccount } from "../lib/account";
import { homeFor } from "../lib/dataService";
import { usePageSEO } from "../lib/seo";
import "./auth.css";

/** A same-site path from ?next= (never another origin). */
const safeNext = (n) => (n && n.startsWith("/") && !n.startsWith("//") && !n.startsWith("/login") ? n : null);

/** /login, /signup and /forgot-password: one page, the flow switches between them. */
export default function Login({ mode }) {
  const [params] = useSearchParams();
  const initial = mode || (["signup", "forgot"].includes(params.get("mode")) ? params.get("mode") : "login");
  usePageSEO({
    title: initial === "signup" ? "Create your account" : initial === "forgot" ? "Reset your password" : "Sign in",
    description: "Sign in to Anobyt to take tests, see your interviews and scorecard.",
    path: initial === "signup" ? "/signup" : "/login",
    noindex: true,
  });
  const nav = useNavigate();
  const { user, loaded } = useAccount();
  const next = safeNext(params.get("next"));

  // Already signed in: straight to their dashboard (or where they were going). Resetting a
  // password stays open to them, since it's also how they set or change one.
  if (loaded && user && initial !== "forgot") return <Navigate to={next || homeFor(user)} replace />;

  return (
    <AuthShell>
      {!loaded ? (
        <Spinner text="Loading…" />
      ) : (
        <AuthFlow initial={initial} next={next} onSignedIn={(u) => nav(next || homeFor(u), { replace: true })} />
      )}
    </AuthShell>
  );
}

// ---- Google / GitHub return page ----

const OAUTH_ERRORS = {
  account_exists_link_required:
    "An account with this email already exists. Sign in with your password or an email code, then connect Google or GitHub from your account page.",
  access_denied: "Sign-in was cancelled.",
  email_not_verified: "Your email isn't verified with this provider. For GitHub, verify it at github.com/settings/emails and try again.",
  identity_already_linked: "This Google or GitHub account is already connected to another Anobyt user.",
  provider_already_linked: "You already have a different account of this provider connected.",
  invalid_state: "The sign-in link expired. Please try again.",
  account_disabled: "This account is disabled. Contact support.",
};

/** /auth/callback: the auth service sends the browser here after Google / GitHub. */
export function AuthCallback() {
  usePageSEO({ title: "Signing you in", description: "Finishing sign-in.", path: "/auth/callback", noindex: true });
  const nav = useNavigate();
  const ran = useRef(false); // StrictMode runs effects twice; the code works only once
  const [error, setError] = useState("");

  useEffect(() => {
    if (ran.current) return;
    ran.current = true;
    const p = new URLSearchParams(window.location.search);
    window.history.replaceState({}, "", window.location.pathname); // hide ?code from the address bar
    const next = safeNext(takeNext());

    if (p.get("code")) {
      exchangeOAuthCode(p.get("code")).then(
        (u) => nav(next || homeFor(u), { replace: true }),
        () => setError("Sign-in expired. Please try again."),
      );
    } else if (p.get("status") === "linked") {
      const name = p.get("provider") === "github" ? "GitHub" : "Google";
      refreshAccount().then(() => nav(`/account?linked=${encodeURIComponent(name)}`, { replace: true }));
    } else {
      const code = p.get("error") || "server_error";
      setError(OAUTH_ERRORS[code] || "Something went wrong. Please try again.");
    }
  }, [nav]);

  return (
    <AuthShell>
      {error ? (
        <div className="au-flow">
          <span className="au-success-ic bad">
            <AlertCircle className="h-6 w-6" />
          </span>
          <h1 className="au-title">Couldn't sign you in</h1>
          <p className="au-lead">{error}</p>
          <Link className="au-btn" to="/login" replace>
            Back to sign in
          </Link>
        </div>
      ) : (
        <Spinner text="Signing you in…" />
      )}
    </AuthShell>
  );
}

function Spinner({ text }) {
  return (
    <div className="au-wait">
      <Loader2 className="h-6 w-6 au-spin" />
      <span>{text}</span>
    </div>
  );
}

// ---- Layout: form on the left, Anobyt on the right ----

export function AuthShell({ children }) {
  return (
    <div className="au">
      <section className="au-main">
        <header className="au-top">
          <Link to="/" className="au-brand-link" aria-label="Anobyt home">
            <img src="/anobyt-icon.svg" alt="" />
            <span>Anobyt</span>
          </Link>
          <ThemeToggle className="icon-btn" />
        </header>
        <div className="au-body">{children}</div>
        {/* Phones don't get the side panel: a compact version of it. */}
        <ul className="au-mob-aud" aria-label="Anobyt is for">
          {AUDIENCES.map(({ icon: Icon, title, cls }) => (
            <li key={title} className={cls}>
              <Icon className="h-4 w-4" /> {title}
            </li>
          ))}
        </ul>
        <footer className="au-bottom">
          <span>© {new Date().getFullYear()} Anobyt</span>
          <span>
            <Link to="/about">About</Link> · <Link to="/faq">Help</Link>
          </span>
        </footer>
      </section>
      <BrandPanel />
    </div>
  );
}

const AUDIENCES = [
  { icon: Landmark, title: "Government", text: "Exam-prep cells, mock tests and tracking for govt. institutes", cls: "b1" },
  { icon: GraduationCap, title: "Colleges", text: "Placement batches, proctored tests and mock interviews", cls: "b2" },
  { icon: School, title: "Schools", text: "Anobyt Junior: coding and aptitude for school students", cls: "b3" },
];

function BrandPanel() {
  return (
    <aside className="au-side" aria-hidden="true">
      <div className="au-side-grid" />
      <div className="au-glow g1" />
      <div className="au-glow g2" />

      <div className="au-side-copy">
        <span className="au-side-eyebrow">One platform · every campus</span>
        <h2>
          Learning, testing and placements, <em>managed in one place.</em>
        </h2>
      </div>

      <div className="au-stage">
        <svg className="au-links" viewBox="0 0 400 400" preserveAspectRatio="none">
          <circle cx="200" cy="200" r="150" className="ring r1" />
          <circle cx="200" cy="200" r="105" className="ring r2" />
          <path d="M200 200 L200 52" className="beam" />
          <path d="M200 200 L72 290" className="beam" />
          <path d="M200 200 L328 290" className="beam" />
        </svg>
        <div className="au-hub">
          <span className="au-hub-pulse" />
          <img src="/anobyt-icon.svg" alt="" />
          <b>Anobyt</b>
        </div>
        {AUDIENCES.map(({ icon: Icon, title, text, cls }) => (
          <div key={title} className={`au-bubble ${cls}`}>
            <span className="au-bubble-ic">
              <Icon className="h-5 w-5" />
            </span>
            <span>
              <b>{title}</b>
              <small>{text}</small>
            </span>
          </div>
        ))}
        <span className="au-dot d1" />
        <span className="au-dot d2" />
        <span className="au-dot d3" />
        <span className="au-dot d4" />
      </div>

      <ul className="au-side-chips">
        <li>
          <Video className="h-4 w-4" /> Mock interviews
        </li>
        <li>
          <ClipboardCheck className="h-4 w-4" /> Proctored tests
        </li>
        <li>
          <BadgeCheck className="h-4 w-4" /> Score cards
        </li>
        <li>
          <Users className="h-4 w-4" /> Batch management
        </li>
      </ul>
    </aside>
  );
}
