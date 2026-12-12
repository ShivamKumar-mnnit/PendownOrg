import { Fragment, useEffect, useState } from "react";
import { Link, Navigate, useLocation, useSearchParams } from "react-router-dom";
import { CheckCircle2, Clock, LayoutDashboard, LogOut, ShieldCheck } from "lucide-react";
import { Page } from "../components/ui";
import { auth } from "../lib/auth";
import { logout, myPayments, rupees, useAccount } from "../lib/account";
import { useProfile } from "../lib/profile";
import MyDetails from "../components/MyDetails";
import { ROLE_LABELS, fmtDay, homeFor, isAdminRole } from "../lib/dataService";
import { usePageSEO } from "../lib/seo";

export default function Account() {
  usePageSEO({ title: "Your account", description: "Your Anobyt profile, password and purchases.", path: "/account", noindex: true });
  const { user, features, loaded } = useAccount();
  const location = useLocation();
  if (!loaded) return <Page narrow={520}><p className="note">Loading…</p></Page>;
  // Older links point at /account?next=…&mode=signup; the sign-in page takes the same parameters.
  if (!user) return <Navigate to={`/login${location.search || "?next=/account"}`} replace />;
  return <Profile user={user} features={features} />;
}

function Profile({ user, features }) {
  const [pays, setPays] = useState(null);
  const profile = useProfile(user);
  useEffect(() => {
    myPayments().then(setPays, () => setPays([]));
  }, []);
  const owned = Object.entries(features || {}).filter(([, f]) => f.has);
  const courseGrants = (user.grants || []).filter((g) => g.type !== "feature");
  const admin = isAdminRole(user);

  return (
    <Page narrow={980}>
      <div className="admin-top">
        <div>
          <span className="eyebrow">{ROLE_LABELS[user.role] || "Account"}</span>
          <h1 style={{ fontSize: 34, marginTop: 8 }}>Hi, {user.name.split(" ")[0]}</h1>
          <p className="note" style={{ marginTop: 4 }}>
            {[user.email, profile.organization, user.createdAt && `Member since ${fmtDay(user.createdAt)}`].filter(Boolean).join(" · ")}
          </p>
        </div>
        <div className="row">
          <Link className="btn" to={homeFor(user)}>
            <LayoutDashboard className="h-4 w-4" /> {user.role === "SUPERADMIN" ? "Admin panel" : admin ? "Trainer dashboard" : "Dashboard"}
          </Link>
          {admin && (
            <Link className="btn ghost" to="/workspace">
              College panel
            </Link>
          )}
          <button type="button" className="btn ghost" onClick={() => logout()}>
            <LogOut className="h-4 w-4" /> Sign out
          </button>
        </div>
      </div>

      <div className="two" style={{ gap: 20, alignItems: "start" }}>
        <MyDetails user={user} profile={profile} />

        <div className="panel">
          <h3 style={{ fontSize: 19 }}>Password and sign-in</h3>
          <SignInMethods user={user} />
          <div style={{ borderTop: "1px solid var(--color-border)", marginTop: 20, paddingTop: 16 }}>
            <p className="note" style={{ marginTop: 0, fontSize: 14 }}>Lost a phone or used a shared computer? Sign out every device at once.</p>
            <button
              type="button"
              className="btn ghost"
              onClick={() => confirm("Sign out on every device, including this one?") && logout(true)}
            >
              Sign out everywhere
            </button>
          </div>
        </div>
      </div>

      <div className="panel" style={{ marginTop: 20 }}>
        <h3 style={{ fontSize: 19 }}>Your premium access</h3>
        {features === null ? (
          <p className="note">Purchases couldn't be loaded right now.</p>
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

      <h3 style={{ fontSize: 19, margin: "28px 0 12px" }}>Purchases</h3>
      {pays === null ? (
        <p className="note">Loading…</p>
      ) : !pays.length ? (
        <div className="empty">
          <b>No purchases yet</b>
          <span>When you buy a course or a tool it shows up here.</span>
        </div>
      ) : (
        <div className="tablewrap">
          <table className="dtable">
            <thead>
              <tr>
                <th>Item</th>
                <th>Amount</th>
                <th>Date</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {pays.map((p) => (
                <tr key={p.id}>
                  <td>{p.title}</td>
                  <td>{rupees(p.amount)}</td>
                  <td>{fmtDay(p.createdAt)}</td>
                  <td>
                    {p.status === "paid" ? (
                      <span className="ok">
                        <CheckCircle2 className="h-4 w-4" style={{ display: "inline", verticalAlign: -3 }} /> Paid
                      </span>
                    ) : p.status === "pending" ? (
                      <span className="note">
                        <Clock className="h-4 w-4" style={{ display: "inline", verticalAlign: -3 }} /> Waiting for confirmation
                      </span>
                    ) : (
                      <span className="bad">{p.status === "rejected" ? "Not confirmed" : "Failed"}</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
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
