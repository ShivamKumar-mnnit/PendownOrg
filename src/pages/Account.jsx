import { Fragment, useState } from "react";
import { Link, Navigate, useLocation, useSearchParams } from "react-router-dom";
import { CalendarDays, Crown, KeyRound, LayoutDashboard, LogOut, ShieldCheck } from "lucide-react";
import { Page, Tile } from "../components/ui";
import { auth } from "../lib/auth";
import { useProfile } from "../lib/profile";
import ActivityFeed from "../components/ActivityFeed";
import Announcements from "../components/Announcements";
import MyDetails from "../components/MyDetails";
import MyRequests from "../components/MyRequests";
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
  const signIn = [user.hasPassword !== false && "Password", ...(user.linkedProviders || []).map((p) => PROVIDERS.find(([id]) => id === p.provider)?.[1] || p.provider)].filter(Boolean);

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
        <Tile icon={ShieldCheck} tone="t3" label="Account type" value={ROLE_LABELS[user.role] || "Student"} hint={user.emailVerified ? "Email verified" : "Email not verified"} />
        <Tile icon={CalendarDays} tone="t5" label="Member since" value={user.createdAt ? fmtDay(user.createdAt) : "—"} />
        <Tile icon={Crown} tone="t6" label="Premium access" value={premium ? premium : "Free"} hint={premium ? (premium === 1 ? "1 plan or course" : `${premium} plans and courses`) : "Free courses, problems and compiler"} />
        <Tile icon={KeyRound} tone="t2" label="Sign-in" value={signIn.length ? signIn.join(", ") : "Email code"} />
      </div>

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
        <MyRequests user={user} />
      </div>

      <div className="panel" style={{ marginTop: 20 }}>
        <h3 style={{ fontSize: 19, display: "flex", gap: 8, alignItems: "center" }}>
          <Crown className="h-5 w-5" /> Your premium access
        </h3>
        {features === null ? (
          <p className="note">Nothing premium yet. Free courses, problems and the compiler are open to you.</p>
        ) : (
          <>
            {!owned.length && !courseGrants.length && <p className="note">Nothing premium yet. Free courses, problems and the compiler are open to you.</p>}
            <ul className="ck">
              {owned.map(([id, f]) => (
                <li key={id}>
                  <b style={{ color: "var(--color-fg)" }}>{f.title}</b>
                  {f.paid ? (f.expiresAt ? ` · until ${fmtDay(f.expiresAt)}` : " · lifetime") : " · free for everyone"}
                </li>
              ))}
              {courseGrants.map((g, i) => (
                <li key={i}>
                  <Link className="linkish" to={`/courses/${g.type === "course" ? g.id : g.courseId}`}>
                    {g.type === "course" ? `Course: ${g.id}` : `Module of ${g.courseId}`}
                  </Link>
                </li>
              ))}
            </ul>
          </>
        )}
        <Link className="btn ghost" to="/premium" style={{ marginTop: 14 }}>
          See premium plans
        </Link>
      </div>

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
