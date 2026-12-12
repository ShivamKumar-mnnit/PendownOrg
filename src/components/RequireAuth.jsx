import { Navigate, useLocation } from "react-router-dom";
import { Page } from "./ui";
import { useAccount } from "../lib/account";

/** Pages only signed-in people can open. Everyone else goes to /login and comes back after. */
export default function RequireAuth({ children }) {
  const { user, loaded } = useAccount();
  const loc = useLocation();
  if (!loaded)
    return (
      <Page narrow={520}>
        <p className="note">Loading…</p>
      </Page>
    );
  if (!user) return <Navigate replace to={`/login?next=${encodeURIComponent(loc.pathname + loc.search + loc.hash)}`} />;
  return children;
}
