import { Link, Navigate, useLocation } from "react-router-dom";
import { Page } from "./ui";
import { ROLE_LABELS, isAdminRole, useAccount, useMentor } from "../lib/account";

const Loading = () => (
  <Page narrow={520}>
    <p className="note">Loading…</p>
  </Page>
);

function Closed({ user, what }) {
  return (
    <Page narrow={520}>
      <div className="panel" style={{ textAlign: "center" }}>
        <h1 style={{ fontSize: 24, margin: "0 0 8px" }}>{what} only</h1>
        <p className="note">
          You're signed in as {user.name} ({ROLE_LABELS[user.role] || user.role}). This area is not open for your account.
        </p>
        <Link className="btn ghost" to="/account" style={{ marginTop: 12 }}>
          Go to your account
        </Link>
      </div>
    </Page>
  );
}

/**
 * Pages only signed-in people can open. Everyone else goes to /login and comes back after.
 * `admin`: ADMIN and SUPER_ADMIN only. `mentor`: accounts for which GET /mentor/me answers 200.
 * Guards are only for convenience; the server checks every call.
 */
export default function RequireAuth({ children, admin = false, mentor = false }) {
  const { user, loaded } = useAccount();
  const loc = useLocation();
  if (!loaded) return <Loading />;
  if (!user) return <Navigate replace to={`/login?next=${encodeURIComponent(loc.pathname + loc.search + loc.hash)}`} />;
  if (admin && !isAdminRole(user)) return <Closed user={user} what="Admins" />;
  if (mentor) return <MentorGate user={user}>{children}</MentorGate>;
  return children;
}

function MentorGate({ user, children }) {
  const m = useMentor();
  if (m === null) return <Loading />;
  if (!m) return <Closed user={user} what="Mentors" />;
  return children;
}
