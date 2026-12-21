import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Activity as ActivityIcon } from "lucide-react";
import { ErrorNote } from "./DataState";
import { fmtWhen, get, itemsOf } from "../lib/data";
import { isAdminRole } from "../lib/account";

// The Activity tab on /account. Everybody: what they did (GET /activities/me). Admins and super
// admins also: their own admin actions, which the server logs for every admin write
// (GET /admin/audit-logs; an admin only ever gets their own, a super admin passes actorId).

const PAGE = 50;

/** Activity types (data service ActivityType) by filter tab. Everything else is "more". */
const PROBLEM_TYPES = ["PROBLEM_ADDED", "PROBLEM_ATTEMPTED", "PROBLEM_SOLVED"];
const LEARNING_TYPES = ["MCQ_SOLVED", "TEST_STARTED", "TEST_SUBMITTED", "RESOURCE_COMPLETED", "STUDY_TASK_COMPLETED", "PROJECT_ENROLLED", "PROJECT_SUBMITTED", "PROJECT_COMPLETED", "DOUBT_SUBMITTED"];

const KIND = {
  PROBLEM_ADDED: "Problem added",
  PROBLEM_ATTEMPTED: "Problem attempted",
  PROBLEM_SOLVED: "Problem solved",
  MCQ_SOLVED: "MCQ solved",
  TEST_STARTED: "Test started",
  TEST_SUBMITTED: "Test submitted",
  RESOURCE_COMPLETED: "Lesson",
  STUDY_TASK_COMPLETED: "Study plan",
  PROJECT_ENROLLED: "Project",
  PROJECT_SUBMITTED: "Project",
  PROJECT_COMPLETED: "Project",
  DOUBT_SUBMITTED: "Doubt",
  INTERVIEW_BOOKED: "Interview",
  SUPPORT_SESSION_BOOKED: "Session",
  WORKSHOP_REGISTERED: "Workshop",
  CAREER_REVIEW_REQUESTED: "Career review",
  SUBSCRIPTION_ACTIVATED: "Plan",
  REQUEST_SUBMITTED: "Request",
  BATCH_JOINED: "Batch",
};

function fromActivity(a) {
  const group = PROBLEM_TYPES.includes(a.type) ? "problems" : LEARNING_TYPES.includes(a.type) ? "learning" : "more";
  // The assessment service records its tests with titles that start with "Started assessment" / "Submitted assessment".
  const assessment = /^(Started|Submitted) assessment /.test(a.title || "");
  const to = !a.referenceId
    ? null
    : PROBLEM_TYPES.includes(a.type)
      ? `/problem/${a.referenceId}`
      : assessment
        ? `/assessments/${a.referenceId}`
        : a.type === "TEST_STARTED"
          ? `/tests/${a.referenceId}`
          : null;
  return { id: `a-${a.id}`, at: a.at, kind: KIND[a.type] || "Activity", text: a.title, group, to };
}

// ---- Admin actions -------------------------------------------------------------------------

/** Named actions the server records on top of the generic "METHOD path" entries. */
const NAMED = {
  ADMIN_ROLE_GRANTED: "Made an account an admin",
  PAYMENT_REFUNDED: "Refunded a payment",
  PLAN_PRICE_CHANGED: "Changed a plan's price",
  SUBSCRIPTION_GRANTED: "Granted a subscription",
  SUBSCRIPTION_TERMINATED: "Ended a subscription",
};

/** Resources behind the generic admin create / update / delete endpoints. */
const NOUNS = {
  announcements: "an announcement",
  batches: "a batch",
  categories: "a student category",
  content: "site content",
  coupons: "a coupon",
  courses: "a course",
  features: "a feature",
  "government/jobs": "a government job",
  "government/results": "a government result",
  "learning-tracks": "a learning track",
  mcqs: "an MCQ",
  mentors: "a mentor",
  "plan-features": "a plan feature",
  plans: "a plan",
  problems: "a problem",
  programs: "a program",
  projects: "a project",
  resources: "a learning resource",
  tests: "a test",
  workshops: "a workshop",
};

/** Specific admin endpoints: [method, path pattern after /api/v1/admin/, text]. */
const ROUTES = [
  ["PUT", /^problems\/([^/]+)\/status$/, "Reviewed a problem (published or rejected it)"],
  ["PUT", /^mcqs\/[^/]+\/status$/, "Reviewed an MCQ (published or rejected it)"],
  ["POST", /^requests\/[^/]+\/approve$/, "Approved a request"],
  ["POST", /^requests\/[^/]+\/reject$/, "Rejected a request"],
  ["POST", /^batches\/[^/]+\/members(\/emails)?$/, "Added students to a batch"],
  ["DELETE", /^batches\/[^/]+\/members\/[^/]+$/, "Removed a student from a batch"],
  ["POST", /^batches\/[^/]+\/join-link$/, "Created a batch join link"],
  ["DELETE", /^batches\/[^/]+\/join-link$/, "Turned off a batch join link"],
  ["DELETE", /^batches\/[^/]+\/invites\/[^/]+$/, "Cancelled a batch invite"],
  ["POST", /^tests\/[^/]+\/questions$/, "Added a question to a test"],
  ["PUT", /^tests\/[^/]+\/questions\/[^/]+$/, "Edited a test question"],
  ["DELETE", /^tests\/[^/]+\/questions\/[^/]+$/, "Removed a test question"],
  ["POST", /^subscriptions\/grant$/, "Granted a subscription"],
  ["POST", /^subscriptions\/[^/]+\/cancel$/, "Cancelled a subscription"],
  ["POST", /^subscriptions\/[^/]+\/suspend$/, "Suspended a subscription"],
  ["POST", /^subscriptions\/[^/]+\/resume$/, "Resumed a subscription"],
  ["POST", /^payments\/orders\/[^/]+\/refund$/, "Refunded a payment"],
  ["PUT", /^students\/[^/]+$/, "Updated a student's account"],
  ["POST", /^government\/import$/, "Started a government jobs import"],
  ["PUT", /^government\/sources\/[^/]+$/, "Changed a government jobs source"],
  ["PUT", /^projects\/assignments\/[^/]+\/mentor$/, "Assigned a mentor to a project"],
  ["PUT", /^workshops\/[^/]+\/registrations\/[^/]+\/attendance$/, "Marked workshop attendance"],
];

/** "PUT /api/v1/admin/problems/abc/status" -> readable text, filter tab and link. */
function describeAdminAction(action) {
  if (NAMED[action]) return { text: NAMED[action], group: "admin" };
  const m = /^(\w+) \/api\/v1\/admin\/(.+)$/.exec(action || "");
  if (!m) return { text: action || "Admin action", group: "admin" };
  const [, method, path] = m;
  const problem = /^problems(?:\/([^/]+))?/.exec(path);
  const group = problem ? "problems" : "admin";
  const to = problem?.[1] ? `/problem/${problem[1]}` : null;
  for (const [verb, re, text] of ROUTES) if (verb === method && re.test(path)) return { text, group, to };
  for (const [base, noun] of Object.entries(NOUNS)) {
    if (path === base && method === "POST") return { text: `Created ${noun}`, group, to };
    if (new RegExp(`^${base}/[^/]+$`).test(path)) {
      if (method === "PUT" || method === "PATCH") return { text: `Updated ${noun}`, group, to };
      if (method === "DELETE") return { text: `Deleted ${noun}`, group, to: null };
    }
  }
  return { text: `${method} ${path}`, group, to };
}

function fromAudit(l) {
  const d = describeAdminAction(l.action);
  return { id: `l-${l.id}`, at: l.at, kind: "Admin", text: d.text, group: d.group, to: d.to };
}

// ---- Loading -------------------------------------------------------------------------------

/** Pages through a list endpoint, keeping what was loaded. Null `path` loads nothing. */
function usePaged(path, query) {
  const [s, setS] = useState({ items: [], page: -1, done: !path, loading: !!path, error: null });
  const key = JSON.stringify(query || {});
  const load = useCallback(
    async (page) => {
      if (!path) return;
      setS((x) => ({ ...x, loading: true, error: null }));
      try {
        const r = await get(path, { ...JSON.parse(key), page, size: PAGE });
        setS((x) => ({ items: page === 0 ? itemsOf(r) : [...x.items, ...itemsOf(r)], page, done: !r?.totalPages || page + 1 >= r.totalPages, loading: false, error: null }));
      } catch (e) {
        setS((x) => ({ ...x, loading: false, error: e }));
      }
    },
    [path, key],
  );
  useEffect(() => {
    load(0);
  }, [load]);
  return { ...s, more: () => load(s.page + 1) };
}

// ---- The tab -------------------------------------------------------------------------------

export default function ActivityFeed({ user }) {
  const admin = isAdminRole(user);
  const isSuper = user.role === "SUPERADMIN";
  const mine = usePaged("/activities/me");
  // An admin gets only their own actions; a super admin would get everybody's without actorId.
  const actions = usePaged(admin ? "/admin/audit-logs" : null, isSuper ? { actorId: user.id } : undefined);
  const [tab, setTab] = useState("all");

  const all = [...mine.items.map(fromActivity), ...actions.items.map(fromAudit)].sort((a, b) => new Date(b.at) - new Date(a.at));
  const tabs = [
    ["all", "All"],
    ["problems", "Problems"],
    ["learning", "Tests and learning"],
    admin ? ["admin", "Admin actions"] : ["more", "Bookings and more"],
  ];
  // Admins: bookings and the like still show under All.
  const shown = tab === "all" ? all : all.filter((x) => x.group === tab);
  const count = (id) => (id === "all" ? all.length : all.filter((x) => x.group === id).length);
  const loading = mine.loading || actions.loading;
  const canMore = !mine.done || !actions.done;

  return (
    <section style={{ marginTop: 32 }}>
      <div className="seg tabs act-tabs" role="tablist" style={{ marginBottom: 14, display: "inline-flex", width: "auto" }}>
        <button type="button" role="tab" aria-selected="true" className="on">
          <ActivityIcon className="h-4 w-4" /> Activity
        </button>
      </div>
      <div className="panel">
        <div className="act-filters" role="tablist" aria-label="Show">
          {tabs.map(([id, t]) => (
            <button key={id} type="button" role="tab" aria-selected={tab === id} className={`chip${tab === id ? " on" : ""}`} onClick={() => setTab(id)}>
              {t} <small>{count(id)}</small>
            </button>
          ))}
        </div>
        <ErrorNote error={mine.error} onRetry={() => mine.more()} />
        <ErrorNote error={actions.error} />
        {shown.length ? (
          <ul className="act-list">
            {shown.map((x) => (
              <li key={x.id}>
                <span className={`tag${x.kind === "Admin" ? " prem" : ""}`}>{x.kind}</span>
                <span className="act-text">{x.to ? <Link to={x.to}>{x.text}</Link> : x.text}</span>
                <time dateTime={x.at}>{fmtWhen(x.at)}</time>
              </li>
            ))}
          </ul>
        ) : (
          !loading && (
            <div className="empty" style={{ margin: "12px 0 0" }}>
              <b>Nothing here yet</b>
              <span>{tab === "all" ? "Solve a problem, take a test or join a batch and it shows here." : "Nothing of this kind yet."}</span>
            </div>
          )
        )}
        {loading && <p className="note">Loading…</p>}
        {canMore && !loading && (
          <button
            type="button"
            className="btn ghost sm"
            style={{ marginTop: 12 }}
            onClick={() => {
              if (!mine.done) mine.more();
              if (!actions.done) actions.more();
            }}
          >
            Show older
          </button>
        )}
      </div>
    </section>
  );
}
