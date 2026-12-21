import { Fragment, useState } from "react";
import { Link, Navigate, useLocation, useSearchParams } from "react-router-dom";
import { BadgeCheck, CalendarDays, Crown, LayoutDashboard, LogOut, MailWarning, ShieldCheck, Trophy } from "lucide-react";
import { Page, Tile } from "../components/ui";
import { auth } from "../lib/auth";
import { useProfile } from "../lib/profile";
import ActivityFeed from "../components/ActivityFeed";
import ActivityCalendar from "../components/ActivityCalendar";
import ContestRating from "../components/ContestRating";
import { useAssess } from "../lib/assessments";
import { fmtRating, tierOf } from "../lib/rating";
import Announcements from "../components/Announcements";
import MyDetails from "../components/MyDetails";
import MyRequests from "../components/MyRequests";
import ProblemProgress from "../components/ProblemProgress";
import { ROLE_LABELS, homeFor, isAdminRole, logout, useAccount } from "../lib/account";
import { fmtDay } from "../lib/data";
import { usePageSEO } from "../lib/seo";

export default function Account() {
  usePageSEO({ title: "Your account", description: "Your Anobyt details, requests and activity.", path: "/account", noindex: true });
  const { user, features, loaded } = useAccount();
  const location = useLocation();
  if (!loaded) return <Page narrow={520}><p className="note">Loading…</p></Page>;
  // Older links point at /account?next=…&mode=signup; the sign-in page takes the same parameters.
  if (!user) return <Navigate to={`/login${location.search || "?next=/account"}`} replace />;
  return <Profile user={user} features={features} />;
}

function Profile({ user, features }) {
  const profile = useProfile(user);
  const owned = Object.entries(features || {}).filter(([, f]) => f.has);
  const courseGrants = (user.grants || []).filter((g) => g.type !== "feature");
  const admin = isAdminRole(user);
  const premium = owned.length + courseGrants.length;
  // The plan shown on the tile: a paid one first, then anything else owned.
  const plan = (owned.find(([, f]) => f.paid) || owned[0])?.[1];
  const planName = plan ? plan.title : courseGrants.length ? (courseGrants.length === 1 ? "1 course" : `${courseGrants.length} courses`) : "Free";
  const planHint = plan ? (plan.paid ? (plan.expiresAt ? `Until ${fmtDay(plan.expiresAt)}` : "Lifetime") : "Free for everyone") : premium ? "Premium courses" : "Free courses, problems and compiler";
  const rating = useAssess("/my/rating");
  const [showRating, setShowRating] = useState(false);
  const tier = tierOf(rating.data?.rating || 0);

  function toggleRating() {
    setShowRating((v) => !v);
    if (!showRating) setTimeout(() => document.getElementById("rating-analytics")?.scrollIntoView({ behavior: "smooth", block: "start" }), 50);
  }

  return (
    <Page>
      <div className="admin-top">
        <div>
          <span className="eyebrow">{ROLE_LABELS[user.role] || "Account"}</span>
          <h1 style={{ fontSize: 34, marginTop: 8 }}>Hi, {user.name.split(" ")[0]}</h1>
          <p className="note" style={{ marginTop: 4 }}>
            {[user.email, profile.organization, user.createdAt && `Member since ${fmtDay(user.createdAt)}`].filter(Boolean).join(" · ")}
          </p>
        </div>
        <div className="row">
          {admin && (
            <Link className="btn" to={homeFor(user)}>
              <LayoutDashboard className="h-4 w-4" /> Admin panel
            </Link>
          )}
          <button type="button" className="btn ghost" onClick={() => logout()}>
            <LogOut className="h-4 w-4" /> Sign out
          </button>
        </div>
      </div>

      <div className="tiles four" style={{ marginBottom: 20 }}>
        <Tile icon={ShieldCheck} tone="t3" label="Account type" value={ROLE_LABELS[user.role] || "Student"}>
          {user.emailVerified ? (
            <small className="tile-status ok">
              <BadgeCheck className="h-4 w-4" /> Email verified
            </small>
          ) : (
            <small className="tile-status bad">
              <MailWarning className="h-4 w-4" /> Email not verified
            </small>
          )}
        </Tile>
        <Tile icon={CalendarDays} tone="t5" label="Member since" value={user.createdAt ? fmtDay(user.createdAt) : "—"} />
        <Tile icon={Crown} tone="t6" label="Premium access" value={planName} to="/pricing">
          <small>{planHint}</small>
          <span className="tile-cta">{plan?.paid ? "Change plan" : "Upgrade plan"} →</span>
        </Tile>
        <Tile icon={Trophy} tone="t2" label="Contest rating" value={rating.error ? "—" : rating.loading ? "…" : fmtRating(rating.data?.rating)} onClick={toggleRating} active={showRating}>
          <small className="tile-status" style={{ color: tier.color }}>
            {rating.error ? "Not available right now" : `${tier.name} · ${rating.data?.contests?.length || 0} rated ${rating.data?.contests?.length === 1 ? "contest" : "contests"}`}
          </small>
          <span className="tile-cta">{showRating ? "Hide rating analytics" : "Rating analytics"} →</span>
        </Tile>
      </div>

      {showRating && <ContestRating data={rating.data} onClose={() => setShowRating(false)} />}

      <Announcements />

      <div className="two" style={{ gap: 20, alignItems: "start" }}>
        <MyDetails user={user} profile={profile}>
          <div style={{ borderTop: "1px solid var(--color-border)", marginTop: 18, paddingTop: 14 }}>
            <h4 style={{ fontSize: 15, margin: 0 }}>Password and sign-in</h4>
            <SignInMethods user={user} />
            <button type="button" className="linkish" onClick={() => confirm("Sign out on every device, including this one?") && logout(true)}>
              Sign out on every device
            </button>
          </div>
        </MyDetails>
        <div style={{ display: "grid", gap: 20 }}>
          <ProblemProgress link />
          <MyRequests user={user} />
        </div>
      </div>

      <ActivityCalendar />

      <ActivityFeed user={user} />
    </Page>
  );
}

const PROVIDERS = [
  ["google", "Google"],
  ["github", "GitHub"],
];

/** Password status, Google / GitHub connections. Passwords are set or changed with an email code. */
function SignInMethods({ user }) {
  const [params] = useSearchParams();
  const linked = params.get("linked");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState("");
  const byProvider = new Map((user.linkedProviders || []).map((p) => [p.provider, p]));

  async function connect(provider) {
    setErr("");
    setBusy(provider);
    try {
      await auth.linkProvider(provider); // navigates away on success
    } catch (e) {
      setErr(e.message);
      setBusy("");
    }
  }

  return (
    <div style={{ marginTop: 14 }}>
      {linked && <p className="note ok" style={{ marginTop: 0 }}>{linked} is now connected to your account.</p>}
      <dl className="kv">
        <dt>Password</dt>
        <dd>
          {user.hasPassword === false ? "Not set" : "Set"}{" "}
          <Link className="linkish" to="/forgot-password" style={{ marginLeft: 8 }}>
            {user.hasPassword === false ? "Set a password" : "Change it"}
          </Link>
        </dd>
        {PROVIDERS.map(([id, label]) => {
          const p = byProvider.get(id);
          return (
            <Fragment key={id}>
              <dt>{label}</dt>
              <dd>
                {p ? (
                  <span className="ok">
                    <ShieldCheck className="h-4 w-4" style={{ display: "inline", verticalAlign: -3 }} /> Connected{p.email ? ` (${p.email})` : ""}
                  </span>
                ) : (
                  <button type="button" className="linkish" disabled={!!busy} onClick={() => connect(id)}>
                    {busy === id ? "Opening…" : `Connect ${label}`}
                  </button>
                )}
              </dd>
            </Fragment>
          );
        })}
      </dl>
      <p className="note" style={{ fontSize: 13 }}>We email you a code to confirm it's you before a password is set or changed. Changing it signs out every device.</p>
      {err && <p className="note bad">{err}</p>}
    </div>
  );
}
