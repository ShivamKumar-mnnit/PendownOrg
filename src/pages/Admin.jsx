import { lazy, Suspense, useEffect, useRef, useState } from "react";
import {
  BookOpen,
  ClipboardList,
  Code2,
  CreditCard,
  Gauge,
  History,
  Inbox as InboxIcon,
  KeyRound,
  Layers,
  LogOut,
  Megaphone,
  Mic,
  BadgeIndianRupee,
  Settings2,
  Trophy,
  UsersRound,
  Users,
} from "lucide-react";
import RequireAuth from "../components/RequireAuth";
import { ROLE_LABELS, logout, reloadRoles, useAccount } from "../lib/account";
import { usePageSEO } from "../lib/seo";

// Admin area for ADMIN and SUPER_ADMIN (auth roles).
// Top row: the data service (data.anobyt.in). Second row (super admin): the site's own
// content tools for CodeVita, courses, events and the site texts, which still live in the
// site functions and ask for the site's admin password.

const data = (name) => lazy(() => import("./admin/DataAdmin").then((m) => ({ default: m[name] })));

// [id, label, icon, component, who, site]: "admin" = every admin, "super" = super admin only.
const TABS = [
  ["overview", "Overview", Gauge, data("Overview"), "admin"],
  ["requests", "Requests", InboxIcon, data("Requests"), "admin"],
  ["students", "Students", Users, data("Students"), "admin"],
  ["plans", "Plans and prices", BadgeIndianRupee, data("Plans"), "admin"],
  ["problems", "Problems", Code2, data("Problems"), "admin"],
  ["announcements", "Announcements", Megaphone, data("Announcements"), "admin"],
  ["batches", "Batches", Layers, data("Batches"), "admin"],
  ["audit", "Audit log", History, data("Audit"), "admin"],
  ["inbox", "Inbox", InboxIcon, lazy(() => import("./admin/Inbox")), "super", true],
  ["tests", "Coding tests", ClipboardList, lazy(() => import("./admin/TestsAdmin")), "super", true],
  ["courses", "Courses", BookOpen, lazy(() => import("./admin/CoursesAdmin")), "super", true],
  ["codevita", "CodeVita", Trophy, lazy(() => import("./admin/CodevitaAdmin")), "super", true],
  ["events", "Events", Mic, lazy(() => import("./admin/EventsAdmin")), "super", true],
  ["users", "Course purchases", UsersRound, lazy(() => import("./admin/UsersAdmin")), "super", true],
  ["payments", "Course payments", CreditCard, lazy(() => import("./admin/PaymentsAdmin")), "super", true],
  ["pricing", "Course prices", BadgeIndianRupee, lazy(() => import("./admin/AccessAdmin")), "super", true],
  ["access", "Access codes", KeyRound, lazy(() => import("./admin/AccessCodes")), "super", true],
  ["site", "Site and FAQ", Settings2, lazy(() => import("./admin/SiteAdmin")), "super", true],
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
  const tabs = TABS.filter((t) => t[4] === "admin" || isSuper);
  const [tab, setTab] = useState(() => {
    const saved = sessionStorage.getItem(TAB_KEY);
    return tabs.some((t) => t[0] === saved) ? saved : tabs[0][0];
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

  const current = tabs.find((t) => t[0] === tab) || tabs[0];
  const C = current[3];
  const main = tabs.filter((t) => !t[5]);
  const site = tabs.filter((t) => t[5]);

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
          {main.map(([id, text, Icon]) => (
            <button key={id} type="button" role="tab" aria-selected={tab === id} className={tab === id ? "on" : ""} onClick={() => choose(id)}>
              <Icon className="h-4 w-4" /> {text}
            </button>
          ))}
        </div>
        {site.length > 0 && (
          <div className="seg tabs" role="tablist" aria-label="Site content" style={{ marginTop: -6, opacity: 0.9 }}>
            {site.map(([id, text, Icon]) => (
              <button key={id} type="button" role="tab" aria-selected={tab === id} className={tab === id ? "on" : ""} onClick={() => choose(id)}>
                <Icon className="h-4 w-4" /> {text}
              </button>
            ))}
          </div>
        )}
        <Suspense fallback={<p className="note">Loading…</p>}>
          <C me={me} onGo={choose} />
        </Suspense>
      </div>
    </section>
  );
}
