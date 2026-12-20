import { lazy, Suspense, useEffect, useRef, useState } from "react";
import {
  ClipboardCheck,
  Code2,
  Gauge,
  History,
  Inbox as InboxIcon,
  Layers,
  LogOut,
  Megaphone,
  BadgeIndianRupee,
  Users,
} from "lucide-react";
import RequireAuth from "../components/RequireAuth";
import { ROLE_LABELS, logout, reloadRoles, useAccount } from "../lib/account";
import { usePageSEO } from "../lib/seo";

// Admin area for ADMIN and SUPER_ADMIN (auth roles).
// Everything here works on the data service (data.anobyt.in).

const data = (name) => lazy(() => import("./admin/DataAdmin").then((m) => ({ default: m[name] })));

// [id, label, icon, component]
const TABS = [
  ["overview", "Overview", Gauge, data("Overview")],
  ["requests", "Requests", InboxIcon, data("Requests")],
  ["students", "Students", Users, data("Students")],
  ["plans", "Plans and prices", BadgeIndianRupee, data("Plans")],
  ["problems", "Problems and MCQs", Code2, data("Problems")],
  ["tests", "Tests", ClipboardCheck, lazy(() => import("./admin/MockTestsAdmin"))],
  ["announcements", "Announcements", Megaphone, data("Announcements")],
  ["batches", "Batches", Layers, data("Batches")],
  ["audit", "Audit log", History, data("Audit")],
];
const TAB_KEY = "anobyt_admin_tab";

export default function Admin() {
  usePageSEO({ title: "Admin", description: "Internal admin panel.", path: "/admin", noindex: true });
  return (
    <RequireAuth admin>
      <Panel />
    </RequireAuth>
  );
}

function Panel() {
  const { user: me } = useAccount();
  const isSuper = me.role === "SUPERADMIN";
  const [tab, setTab] = useState(() => {
    const saved = sessionStorage.getItem(TAB_KEY);
    return TABS.some((t) => t[0] === saved) ? saved : TABS[0][0];
  });
  const choose = (id) => {
    setTab(id);
    sessionStorage.setItem(TAB_KEY, id);
  };

  // Lost the admin role? Admin calls answer 403: refresh the token and reload the role.
  // If it is gone, RequireAuth closes this area.
  const lastCheck = useRef(0);
  useEffect(() => {
    const onForbidden = () => {
      if (Date.now() - lastCheck.current < 30_000) return;
      lastCheck.current = Date.now();
      reloadRoles().catch(() => {});
    };
    window.addEventListener("anobyt:admin-forbidden", onForbidden);
    return () => window.removeEventListener("anobyt:admin-forbidden", onForbidden);
  }, []);

  const current = TABS.find((t) => t[0] === tab) || TABS[0];
  const C = current[3];

  return (
    <section className="page">
      <div className="wrap" style={{ maxWidth: 1200 }}>
        <div className="admin-top">
          <div>
            <span className="eyebrow">{ROLE_LABELS[me.role]}</span>
            <h1 style={{ fontSize: "clamp(28px, 4vw, 38px)", marginTop: 6 }}>{isSuper ? "Manage Anobyt" : `Hi, ${me.name.split(" ")[0]}`}</h1>
          </div>
          <button type="button" className="btn ghost" onClick={() => logout()}>
            <LogOut className="h-4 w-4" /> Sign out
          </button>
        </div>
        <div className="seg tabs" role="tablist" aria-label="Admin sections">
          {TABS.map(([id, text, Icon]) => (
            <button key={id} type="button" role="tab" aria-selected={tab === id} className={tab === id ? "on" : ""} onClick={() => choose(id)}>
              <Icon className="h-4 w-4" /> {text}
            </button>
          ))}
        </div>
        <Suspense fallback={<p className="note">Loading…</p>}>
          <C me={me} onGo={choose} />
        </Suspense>
      </div>
    </section>
  );
}
