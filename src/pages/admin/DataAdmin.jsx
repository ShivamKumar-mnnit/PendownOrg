import { useState } from "react";
import { BadgeIndianRupee, CalendarDays, ClipboardCheck, Users } from "lucide-react";
import { ErrorNote, ListState, Loading, Pager, Status } from "../../components/DataState";
import { Tile } from "../../components/ui";
import QuestionForm from "../../components/QuestionForm";
import { auth } from "../../lib/auth";
import { del, diffClass, fmtDay, fmtWhen, get, itemsOf, label, money, post, put, useData } from "../../lib/data";
import { useAct } from "../../lib/useAct";
import McqsAdmin from "./McqsAdmin";
import StudentPicker from "./StudentPicker";

// Admin area on the data service (/admin/**). The server checks every call; these screens
// only hide what a role cannot do. An admin gets only the students, requests and problems of
// the batches that belong to them (batch.adminEmail); the super admin gets everything. Only the super admin approves or rejects requests,
// changes prices and removes admin rights. Refunds, suspending and price changes ask first.

// ---------------------------------------------------------------- Overview

export function Overview() {
  const o = useData("/admin/analytics/overview");
  const rev = useData("/admin/analytics/revenue", { months: 12 });
  if (o.loading && !o.data) return <Loading />;
  if (o.error) return <ErrorNote error={o.error} onRetry={o.reload} />;
  const d = o.data;
  const months = Array.isArray(rev.data) ? rev.data : [];
  const max = Math.max(1, ...months.map((m) => Number(m.revenue) || 0));
  return (
    <div className="dash">
      <div className="tiles four" style={{ marginBottom: 20 }}>
        <Tile icon={Users} tone="t3" label="Total Students" value={(d.students ?? 0).toLocaleString("en-IN")} hint={`${d.newStudentsLast30Days ?? 0} new in 30 days`} />
        <Tile icon={BadgeIndianRupee} tone="t2" label="Active Plans" value={d.activeSubscriptions ?? 0} hint={(d.activeSubscriptionsByPlan || []).map((x) => `${label(x.key)} ${x.count}`).join(" · ")} />
        <Tile icon={ClipboardCheck} tone="t5" label="Tests in 30 days" value={d.testsTakenLast30Days ?? 0} />
        <Tile icon={CalendarDays} tone="t4" label="Upcoming Sessions" value={(d.upcomingInterviews || 0) + (d.upcomingSupportSessions || 0)} hint={`${d.upcomingInterviews ?? 0} interviews · ${d.upcomingSupportSessions ?? 0} one-to-one`} />
      </div>
      <div className="dash-grid">
        <section className="panel">
          <h3 className="dash-h">Open work</h3>
          <ul className="mini">
            {Object.entries(d.pending || {}).map(([k, v]) => (
              <li key={k} className="mini-row">
                <span>
                  <b>{label(k.replace(/([A-Z])/g, "_$1"))}</b>
                </span>
                <span className={`tag ${v ? "med" : "free"}`}>{v}</span>
              </li>
            ))}
          </ul>
        </section>
        <section className="panel">
          <h3 className="dash-h">Students by type</h3>
          <ul className="mini">
            {(d.studentsByCategory || []).map((x) => (
              <li key={x.key} className="mini-row">
                <span>
                  <b>{label(x.key)}</b>
                </span>
                <b>{x.count}</b>
              </li>
            ))}
          </ul>
        </section>
        <section className="panel">
          <h3 className="dash-h">Revenue by month</h3>
          {!months.length ? (
            <p className="note">No paid orders yet.</p>
          ) : (
            <div className="rev">
              {months.map((m) => (
                <div key={m.month} title={`${m.month}: ${money(m.revenue)} · ${m.orders} orders`}>
                  <i style={{ height: `${Math.max(3, (Number(m.revenue) / max) * 100)}%` }} />
                  <small>{m.month.slice(5)}</small>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- Requests

export function Requests({ me }) {
  const isSuper = me.role === "SUPERADMIN";
  const [status, setStatus] = useState("PENDING");
  const [page, setPage] = useState(0);
  const list = useData("/admin/requests", { status, page, size: 20 });
  const [answer, setAnswer] = useState({});
  const a = useAct();
  const decide = (r, how) => {
    if (how === "reject" && !answer[r.id]?.trim() && !confirm("Reject without a message?")) return;
    if (how === "approve" && !confirm(`Approve “${r.title}” and e-mail ${r.userEmail}?`)) return;
    a.run(r.id + how, () => post(`/admin/requests/${r.id}/${how}`, { response: answer[r.id]?.trim() || undefined }), list.reload);
  };
  return (
    <section className="panel">
      <div className="pick" style={{ marginBottom: 12 }}>
        {["PENDING", "APPROVED", "REJECTED", "WITHDRAWN", ""].map((s) => (
          <button key={s || "all"} type="button" className={`chip${status === s ? " on" : ""}`} onClick={() => (setStatus(s), setPage(0))}>
            {s ? label(s) : "All"}
          </button>
        ))}
      </div>
      {isSuper ? (
        <p className="note">Workshop and session bookings arrive here. Approving one e-mails the person from the Anobyt mailbox.</p>
      ) : (
        <p className="note">Requests of the students in your batches. Only the super admin approves or rejects them.</p>
      )}
      <ErrorNote error={a.err} />
      <ListState state={list} items={itemsOf(list.data)} empty="No requests here">
        {(items) => (
          <ul className="mini">
            {items.map((r) => (
              <li key={r.id}>
                <div className="mini-row">
                  <span>
                    <b>{r.title}</b>
                    <small>
                      {label(r.type)} · {r.userName} ({r.userEmail}) · plan {r.planCode || "none"} · {fmtDay(r.createdAt)} · <Status value={r.status} />
                    </small>
                    {r.description && <small style={{ whiteSpace: "pre-line" }}>{r.description}</small>}
                    {r.batch && (
                      <small>
                        Batch: {r.batch.name} · {label(r.batch.categoryCode)} · {r.batch.schedule} · from {fmtDay(r.batch.startDate)} · {r.batch.capacity} seats
                      </small>
                    )}
                    {r.response && <small className="reply">Answer: “{r.response}”</small>}
                    {r.status === "APPROVED" && r.mailAttempts > 0 && (
                      <small className={r.approvalEmailed ? "ok" : "bad"}>
                        {r.approvalEmailed ? "✓ Approval mail sent" : "Approval mail not sent yet; it is tried again every 5 minutes"}
                      </small>
                    )}
                  </span>
                </div>
                {isSuper && r.status === "PENDING" && (
                  <div className="row" style={{ marginTop: 8 }}>
                    <input className="inp" style={{ flex: 1, minWidth: 200 }} placeholder="Note in the approval mail (optional)" value={answer[r.id] || ""} onChange={(e) => setAnswer({ ...answer, [r.id]: e.target.value })} />
                    <button type="button" className="btn sm" disabled={!!a.busy} onClick={() => decide(r, "approve")}>
                      {a.busy === r.id + "approve" ? "…" : "Approve & send mail"}
                    </button>
                    <button type="button" className="btn ghost sm" disabled={!!a.busy} onClick={() => decide(r, "reject")}>
                      {a.busy === r.id + "reject" ? "…" : "Reject"}
                    </button>
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}
      </ListState>
      <Pager data={list.data} page={page} setPage={setPage} />
      {isSuper && <VisitorMessages />}
    </section>
  );
}

/** Forms sent by visitors who weren't signed in (no account, so no request to approve). */
function VisitorMessages() {
  const [page, setPage] = useState(0);
  const list = useData("/admin/contact-messages", { page, size: 10 });
  return (
    <div style={{ borderTop: "1px solid var(--color-border)", marginTop: 18, paddingTop: 14 }}>
      <h4 style={{ fontSize: 15, margin: "0 0 4px" }}>From visitors without an account</h4>
      <p className="note" style={{ marginTop: 0 }}>Reply to them by e-mail.</p>
      <ListState state={list} items={itemsOf(list.data)} empty="Nothing yet">
        {(items) => (
          <ul className="mini">
            {items.map((m) => (
              <li key={m.id}>
                <div className="mini-row">
                  <span>
                    <b>{m.subject}</b>
                    <small>
                      {m.name} ({m.email}){m.phone ? ` · ${m.phone}` : ""} · {fmtDay(m.createdAt)}
                    </small>
                    {Object.entries(m.fields || {}).map(([k, v]) => (
                      <small key={k}>
                        {k}: {v}
                      </small>
                    ))}
                    {m.message && <small style={{ whiteSpace: "pre-line" }}>{m.message}</small>}
                  </span>
                  <a className="btn ghost sm" href={`mailto:${m.email}?subject=${encodeURIComponent("Re: " + m.subject)}`}>
                    Reply
                  </a>
                </div>
              </li>
            ))}
          </ul>
        )}
      </ListState>
      <Pager data={list.data} page={page} setPage={setPage} />
    </div>
  );
}

// ---------------------------------------------------------------- Students

const ROLE_NAMES = { ADMIN: "Admin", SUPER_ADMIN: "Super admin" };

export function Students({ me }) {
  const isSuper = me.role === "SUPERADMIN";
  const [role, setRole] = useState(isSuper ? "USER" : "");
  const [q, setQ] = useState("");
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(0);
  const [open, setOpen] = useState(null);
  const list = useData("/admin/students", { q: query, role, page, size: 20 });
  if (open) return <StudentDetail userId={open} me={me} onBack={() => setOpen(null)} />;
  return (
    <section className="panel">
      {isSuper && (
        <div className="row" role="group" aria-label="Show" style={{ marginBottom: 12, gap: 8 }}>
          {[
            ["USER", "Only students"],
            ["ADMIN", "Only admins"],
            ["", "Everyone"],
          ].map(([key, text]) => (
            <button
              key={text}
              type="button"
              className={`chip${role === key ? " on" : ""}`}
              aria-pressed={role === key}
              onClick={() => {
                setRole(key);
                setPage(0);
              }}
            >
              {text}
            </button>
          ))}
          {list.data && <span className="note" style={{ margin: 0 }}>{list.data.totalItems} found</span>}
        </div>
      )}
      <form
        className="row"
        style={{ marginBottom: 12 }}
        onSubmit={(e) => {
          e.preventDefault();
          setQuery(q.trim());
          setPage(0);
        }}
      >
        <input className="inp" style={{ flex: 1 }} value={q} onChange={(e) => setQ(e.target.value)} placeholder={isSuper ? "Search by name or email" : "Search the students of your batches"} aria-label="Search students" />
        <button type="submit" className="btn sm">
          Search
        </button>
      </form>
      <ListState state={list} items={itemsOf(list.data)} empty={role === "ADMIN" ? "No admins found" : "No students found"} emptyText={isSuper ? undefined : "You see the students of your own batches. Add them under Batches."}>
        {(items) => (
          <ul className="mini">
            {items.map((s) => (
              <li key={s.id} className="mini-row">
                <span>
                  <b>{s.name}</b>
                  <small>
                    {s.email} · {ROLE_NAMES[s.role] ? `${ROLE_NAMES[s.role]} · ` : ""}
                    {label(s.categoryCode) || "No type yet"} {s.education?.institution ? `· ${s.education.institution}` : ""}
                  </small>
                </span>
                <button type="button" className="btn ghost sm" onClick={() => setOpen(s.userId)}>
                  Open
                </button>
              </li>
            ))}
          </ul>
        )}
      </ListState>
      <Pager data={list.data} page={page} setPage={setPage} />
    </section>
  );
}

function StudentDetail({ userId, me, onBack }) {
  const isSuper = me.role === "SUPERADMIN";
  const st = useData(`/admin/students/${userId}`);
  const subs = useData("/admin/subscriptions", { userId });
  const orders = useData("/admin/payments/orders", { userId });
  const acts = useData("/admin/activities", { userId, size: 20 });
  const plans = useData("/plans");
  const a = useAct();
  const [grant, setGrant] = useState({ plan: "STARTER", durationMonths: 1, reason: "" });
  const [msg, setMsg] = useState("");

  const reloadAll = () => (subs.reload(), orders.reload(), st.reload());
  const suspend = (s) => {
    const reason = prompt(`Suspend ${s.planName} for this student? Reason:`);
    if (reason) a.run("s" + s.id, () => post(`/admin/subscriptions/${s.id}/suspend`, { reason }), reloadAll);
  };
  const resume = (s) => {
    const reason = prompt("Resume this plan? Reason:");
    if (reason) a.run("r" + s.id, () => post(`/admin/subscriptions/${s.id}/resume`, { reason }), reloadAll);
  };
  const refund = (o) => {
    const reason = prompt(`Refund ${money(o.amount, o.currency)} in full? This ends the plan. Reason:`);
    if (reason) a.run("f" + o.id, () => post(`/admin/payments/orders/${o.id}/refund`, { reason }), reloadAll);
  };
  const removeAdmin = () => {
    if (confirm("Remove admin rights from this account? They become a student (USER) with their next token refresh."))
      a.run("role", () => auth.setRole(userId, "USER"), () => setMsg("Admin rights removed."));
  };

  if (st.loading && !st.data) return <Loading />;
  if (st.error) return <ErrorNote error={st.error} onRetry={st.reload} />;
  const p = st.data.profile || {};
  return (
    <div className="dash">
      <button type="button" className="linkish" onClick={onBack}>
        ← All students
      </button>
      <div className="panel" style={{ marginTop: 10 }}>
        <h3 className="dash-h">{p.name}</h3>
        <dl className="kv">
          <dt>Email</dt>
          <dd>{p.email}</dd>
          {p.phone && (
            <>
              <dt>Phone</dt>
              <dd>{p.phone}</dd>
            </>
          )}
          <dt>Role</dt>
          <dd>{ROLE_NAMES[p.role] || "Student"}</dd>
          <dt>Type</dt>
          <dd>{label(p.categoryCode) || "—"}</dd>
          {p.education?.institution && (
            <>
              <dt>Education</dt>
              <dd>{[p.education.institution, p.education.degree, p.education.branch, p.education.graduationYear].filter(Boolean).join(", ")}</dd>
            </>
          )}
          {(p.goals || []).length > 0 && (
            <>
              <dt>Goals</dt>
              <dd>{p.goals.join(", ")}</dd>
            </>
          )}
          <dt>Streak</dt>
          <dd>
            {st.data.streak?.current ?? 0} days (longest {st.data.streak?.longest ?? 0})
          </dd>
          <dt>Progress</dt>
          <dd>
            {st.data.progress?.testsCompleted ?? 0} tests · {st.data.progress?.problems?.solved ?? 0} problems solved
          </dd>
        </dl>
        {isSuper && (
          <button type="button" className="linkish" disabled={!!a.busy} onClick={removeAdmin}>
            Remove admin rights
          </button>
        )}
        {msg && <p className="note ok">{msg}</p>}
        <ErrorNote error={a.err} />
      </div>
      <div className="dash-grid">
        <section className="panel">
          <h3 className="dash-h">Plans</h3>
          <ListState state={subs} items={itemsOf(subs.data)} empty="No plans">
            {(items) => (
              <ul className="mini">
                {items.map((s) => (
                  <li key={s.id} className="mini-row">
                    <span>
                      <b>{s.planName}</b>
                      <small>
                        {label(s.type)} · {s.startsAt ? `${fmtDay(s.startsAt)} to ${fmtDay(s.endsAt)}` : fmtDay(s.createdAt)} · {money(s.amountPaid, s.currency)} · <Status value={s.status} />
                      </small>
                    </span>
                    {s.status === "ACTIVE" && (
                      <button type="button" className="linkish" disabled={!!a.busy} onClick={() => suspend(s)}>
                        Suspend
                      </button>
                    )}
                    {s.status === "SUSPENDED" && (
                      <button type="button" className="linkish" disabled={!!a.busy} onClick={() => resume(s)}>
                        Resume
                      </button>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </ListState>
          <form
            className="work-form"
            onSubmit={(e) => {
              e.preventDefault();
              if (confirm(`Give ${grant.plan} for ${grant.durationMonths} month(s) for free?`))
                a.run("grant", () => post("/admin/subscriptions/grant", { userId, plan: grant.plan, durationMonths: Number(grant.durationMonths), reason: grant.reason.trim() }), reloadAll);
            }}
          >
            <b style={{ fontSize: 14 }}>Give a plan for free</b>
            <div className="row">
              <select className="inp" style={{ width: "auto" }} value={grant.plan} onChange={(e) => setGrant({ ...grant, plan: e.target.value })}>
                {itemsOf(plans.data).map((x) => (
                  <option key={x.code} value={x.code}>
                    {x.name}
                  </option>
                ))}
              </select>
              <input className="inp" style={{ width: 90 }} type="number" min="1" max="36" value={grant.durationMonths} onChange={(e) => setGrant({ ...grant, durationMonths: e.target.value })} aria-label="Months" />
              <input className="inp" style={{ flex: 1, minWidth: 140 }} placeholder="Reason" required value={grant.reason} onChange={(e) => setGrant({ ...grant, reason: e.target.value })} />
              <button type="submit" className="btn sm" disabled={!!a.busy}>
                Give
              </button>
            </div>
            <small className="note" style={{ margin: 0 }}>A plan given for free does not count as paid (no admin access).</small>
          </form>
        </section>
        <section className="panel">
          <h3 className="dash-h">Payments</h3>
          <ListState state={orders} items={itemsOf(orders.data)} empty="No payments">
            {(items) => (
              <ul className="mini">
                {items.map((o) => (
                  <li key={o.id} className="mini-row">
                    <span>
                      <b>{o.description}</b>
                      <small>
                        {money(o.amount, o.currency)} · {fmtDay(o.paidAt || o.createdAt)} · <Status value={o.status} />
                      </small>
                    </span>
                    {o.status === "PAID" && (
                      <button type="button" className="linkish" disabled={!!a.busy} onClick={() => refund(o)}>
                        Refund
                      </button>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </ListState>
        </section>
        <section className="panel">
          <h3 className="dash-h">Activity</h3>
          <ListState state={acts} items={itemsOf(acts.data)} empty="No activity">
            {(items) => (
              <ol className="timeline">
                {items.map((x) => (
                  <li key={x.id}>
                    <b>{x.title}</b>
                    <small>
                      {label(x.type)} · {fmtWhen(x.at)}
                    </small>
                  </li>
                ))}
              </ol>
            )}
          </ListState>
        </section>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- Plans and prices

/** PUT replaces the whole plan: load it, change it, send every field back. Super admin only. */
export function Plans({ me }) {
  const isSuper = me.role === "SUPERADMIN";
  const list = useData("/admin/plans");
  const [edit, setEdit] = useState({});
  const a = useAct();
  const save = (p) => {
    const e = edit[p.id] || {};
    const price = e.price ?? p.price;
    const discountPercentage = e.discountPercentage ?? p.discountPercentage;
    if (!confirm(`Change ${p.name}: price ${money(p.price, p.currency)} → ${money(price, p.currency)}, discount ${p.discountPercentage}% → ${discountPercentage}%?\nExisting subscriptions keep their price.`)) return;
    const { id, createdAt, updatedAt, ...rest } = p;
    void createdAt;
    void updatedAt;
    a.run(id, () => put(`/admin/plans/${id}`, { ...rest, price: Number(price), discountPercentage: Number(discountPercentage), active: e.active ?? p.active }), () => {
      setEdit({ ...edit, [id]: undefined });
      list.reload();
    });
  };
  return (
    <section className="panel">
      <p className="note" style={{ marginTop: 0 }}>
        A plan with price 0 is “Coming soon” on the website. {isSuper ? "Price changes are audited and never change existing subscriptions." : "Only the super admin changes prices."}
      </p>
      <ErrorNote error={a.err} />
      <ListState state={list} items={itemsOf(list.data)} empty="No plans">
        {(items) => (
          <ul className="mini">
            {items.map((p) => {
              const e = edit[p.id] || {};
              return (
                <li key={p.id} className="mini-row" style={{ flexWrap: "wrap" }}>
                  <span>
                    <b>
                      {p.name} <small>({p.code})</small>
                    </b>
                    <small>
                      {p.durationMonths} months · now {money(p.price, p.currency)} · discount {p.discountPercentage}% · {p.active ? "active" : "hidden"}
                    </small>
                  </span>
                  {isSuper && (
                    <span className="row" style={{ gap: 6 }}>
                      <label className="sr-only" htmlFor={`price-${p.id}`}>
                        Price
                      </label>
                      <input id={`price-${p.id}`} className="inp" style={{ width: 110 }} type="number" min="0" step="1" value={e.price ?? p.price} onChange={(ev) => setEdit({ ...edit, [p.id]: { ...e, price: ev.target.value } })} />
                      <input className="inp" style={{ width: 80 }} type="number" min="0" max="100" value={e.discountPercentage ?? p.discountPercentage} onChange={(ev) => setEdit({ ...edit, [p.id]: { ...e, discountPercentage: ev.target.value } })} aria-label="Discount %" />
                      <span className="note" style={{ margin: 0 }}>%</span>
                      <button type="button" className="btn sm" disabled={!!a.busy || !edit[p.id]} onClick={() => save(p)}>
                        {a.busy === p.id ? "…" : "Save"}
                      </button>
                    </span>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </ListState>
    </section>
  );
}

// ---------------------------------------------------------------- Problems and MCQs

export function Problems({ me }) {
  const isSuper = me.role === "SUPERADMIN";
  const [kind, setKind] = useState("coding"); // or "mcq"
  const [status, setStatus] = useState("PENDING_REVIEW");
  const [adding, setAdding] = useState(false);
  const [batchId, setBatchId] = useState("");
  const list = useData(kind === "coding" ? "/admin/problems" : null, { status, batchId, size: 30 });
  const batches = itemsOf(useData("/admin/batches", { size: 100 }).data);
  const [open, setOpen] = useState(null);
  const [note, setNote] = useState("");
  const [forBatch, setForBatch] = useState(""); // publish a student's problem for this batch only
  const a = useAct();
  const toggle = (id) => {
    setOpen(open === id ? null : id);
    setNote("");
    setForBatch("");
  };
  const decide = (p, s) =>
    a.run(p.id + s, () => put(`/admin/problems/${p.id}/status`, { status: s, note: note.trim() || undefined, batchId: (s === "PUBLISHED" && forBatch) || undefined }), () => (toggle(p.id), list.reload()));
  if (adding)
    return (
      <>
        <button type="button" className="linkish" onClick={() => (setAdding(false), list.reload())}>
          ← Back to the list
        </button>
        <QuestionForm
          kind={kind}
          admin
          superAdmin={isSuper}
          codingIntro={isSuper ? "Add a problem for every student or for one batch. It goes live at once." : "Add a problem for one batch. It goes live at once; only members of the batch see it."}
          mcqIntro={isSuper ? "Add an MCQ for every student or for one batch. It goes live at once." : "Add an MCQ for one batch. It goes live at once; only members of the batch see it."}
          onDone={(_, added) => (setAdding(false), setKind(added), setStatus("PUBLISHED"), list.reload())}
        />
      </>
    );
  return (
    <section className="panel">
      <div className="row" style={{ justifyContent: "space-between", marginBottom: 12 }}>
        <div className="pick">
          <span className="langs" role="group" aria-label="Kind of question">
            {[
              ["coding", "Coding problems"],
              ["mcq", "MCQs"],
            ].map(([k, t]) => (
              <button key={k} type="button" className={kind === k ? "on" : ""} aria-pressed={kind === k} onClick={() => (setKind(k), setOpen(null))}>
                {t}
              </button>
            ))}
          </span>
          <select className="inp" style={{ width: "auto" }} value={batchId} onChange={(e) => setBatchId(e.target.value)} aria-label="Batch">
            <option value="">All batches</option>
            {batches.map((b) => (
              <option key={b.id} value={b.id}>
                {b.name}
              </option>
            ))}
          </select>
        </div>
        <button type="button" className="btn sm" onClick={() => setAdding(true)}>
          + Add a question
        </button>
      </div>
      {kind === "mcq" ? (
        <McqsAdmin key={batchId} isSuper={isSuper} batches={batches} status={status} setStatus={setStatus} batchId={batchId} />
      ) : (
      <>
      <div className="pick" style={{ marginBottom: 12 }}>
        {[
          ["PENDING_REVIEW", "In review"],
          ["PUBLISHED", "Published"],
          ["ARCHIVED", "For tests only"],
          ["REJECTED", "Rejected"],
        ].map(([s, t]) => (
          <button key={s} type="button" className={`chip${status === s ? " on" : ""}`} onClick={() => setStatus(s)}>
            {t}
          </button>
        ))}
      </div>
      <ErrorNote error={a.err} />
      <ListState state={list} items={itemsOf(list.data)} empty="Nothing here">
        {(items) => (
          <ul className="mini">
            {items.map((p) => (
              <li key={p.id}>
                <div className="mini-row">
                  <span>
                    <b>{p.number != null && `${p.number}. `}{p.title}</b>
                    <small>
                      <span className={`tag ${diffClass(p.difficulty)}`}>{label(p.difficulty)}</span> {(p.topics || []).join(", ")} · by {p.authorName} · {(p.testCases || []).filter((t) => t.visible).length} visible + {(p.testCases || []).filter((t) => !t.visible).length} hidden tests · {p.batchId ? `batch ${batches.find((b) => b.id === p.batchId)?.name || ""}` : p.status === "PUBLISHED" ? "everyone" : "no batch yet"}
                    </small>
                  </span>
                  <button type="button" className="btn ghost sm" onClick={() => toggle(p.id)}>
                    {open === p.id ? "Close" : "Review"}
                  </button>
                </div>
                {open === p.id && (
                  <div className="work-form">
                    <p style={{ whiteSpace: "pre-wrap", margin: 0 }}>{p.statement}</p>
                    {(p.examples || []).map((x, i) => (
                      <pre key={i} className="mono" style={{ margin: 0 }}>
                        in: {x.input} → out: {x.output}
                      </pre>
                    ))}
                    {(p.testCases || []).map((x, i) => (
                      <pre key={"t" + i} className="mono" style={{ margin: 0, opacity: 0.8 }}>
                        test {i + 1}: {x.input} → {x.expectedOutput}
                      </pre>
                    ))}
                    {p.editorial && <p style={{ whiteSpace: "pre-wrap", margin: 0 }}>Editorial: {p.editorial}</p>}
                    {p.leetcodeUrl && (
                      <a className="linkish" href={p.leetcodeUrl} target="_blank" rel="noopener noreferrer">
                        {p.leetcodeUrl}
                      </a>
                    )}
                    <input className="inp" placeholder="Note to the author (optional)" value={note} onChange={(e) => setNote(e.target.value)} />
                    {p.status !== "PUBLISHED" && !p.batchId && (isSuper || batches.length > 1) && (
                      <select className="inp" value={forBatch} onChange={(e) => setForBatch(e.target.value)} aria-label="Publish for">
                        <option value="">{isSuper ? "Publish for every student" : "Publish for the batch of the student"}</option>
                        {batches.map((b) => (
                          <option key={b.id} value={b.id}>
                            Publish for batch {b.name}
                          </option>
                        ))}
                      </select>
                    )}
                    {p.status !== "PUBLISHED" && !isSuper && <small className="note" style={{ margin: 0 }}>Published problems show to the batch only. The super admin can publish for everyone.</small>}
                    <div className="row">
                      {p.status !== "PUBLISHED" && (
                        <button type="button" className="btn sm" disabled={!!a.busy} onClick={() => decide(p, "PUBLISHED")}>
                          Publish
                        </button>
                      )}
                      {p.status === "PUBLISHED" && (
                        <button type="button" className="btn ghost sm" disabled={!!a.busy} onClick={() => decide(p, "ARCHIVED")} title="Students can't practise it, but tests can use it">
                          Keep for tests only
                        </button>
                      )}
                      {p.status !== "REJECTED" && (
                        <button type="button" className="btn ghost sm" disabled={!!a.busy} onClick={() => decide(p, "REJECTED")}>
                          Reject
                        </button>
                      )}
                    </div>
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}
      </ListState>
      </>
      )}
    </section>
  );
}

// ---------------------------------------------------------------- Announcements

// Audiences the super admin can pick without a batch. The server knows only "everyone" and
// "these account ids", so "all students" and "all admins" send the ids of the accounts that
// exist now: people who sign up or become admin later won't get it.
const AUDIENCES = [
  ["all", "Everyone (students and admins)"],
  ["students", "All students"],
  ["admins", "All admins"],
  ["some", "Selected accounts"],
];
const ROLES_FOR = { students: ["USER"], admins: ["ADMIN", "SUPER_ADMIN"] };
const MAX_RECIPIENTS = 1000; // the server's limit on studentIds

/** Every account id with one of these roles (GET /admin/students?role=…, page by page). */
async function idsWithRoles(roles) {
  const ids = new Set();
  for (const role of roles) {
    for (let page = 0; ; page++) {
      const r = await get("/admin/students", { role, page, size: 100 });
      itemsOf(r).forEach((s) => ids.add(s.userId));
      if (ids.size > MAX_RECIPIENTS) throw new Error(`More than ${MAX_RECIPIENTS} accounts: choose "Everyone" or a batch instead.`);
      if (!r?.totalPages || page + 1 >= r.totalPages) break;
    }
  }
  if (!ids.size) throw new Error("No accounts found for this audience.");
  return [...ids];
}

/** An admin announces to one of their batches, the super admin to a batch, everyone, all students, all admins or chosen accounts. */
export function Announcements({ me }) {
  const isSuper = me.role === "SUPERADMIN";
  const list = useData("/admin/announcements", { size: 30 });
  const batches = useData("/admin/batches", { size: 100 });
  const myBatches = itemsOf(batches.data);
  const empty = { title: "", message: "", batchId: "", to: "all", some: false, picked: [], pinned: false };
  const [f, setF] = useState(empty);
  const a = useAct();
  return (
    <div className="two" style={{ gap: 20, alignItems: "start" }}>
      <form
        className="panel"
        onSubmit={(e) => {
          e.preventDefault();
          if (f.some && !f.picked.length) return; // an empty list would mean everyone
          const byRole = !f.batchId && ROLES_FOR[f.to];
          const send = async () => {
            const studentIds = byRole ? await idsWithRoles(byRole) : f.some ? f.picked.map((s) => s.userId) : [];
            return post("/admin/announcements", {
              title: f.title.trim(),
              message: f.message.trim(),
              batchId: f.batchId || undefined,
              studentIds,
              pinned: f.pinned,
              status: "PUBLISHED",
            });
          };
          a.run("new", send, () => {
            setF(empty);
            list.reload();
          });
        }}
      >
        <h3 className="dash-h">New announcement</h3>
        <label className="lbl">
          Title
          <input className="inp" required maxLength={150} value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} />
        </label>
        <label className="lbl">
          Message
          <textarea className="inp" rows={3} required maxLength={2000} value={f.message} onChange={(e) => setF({ ...f, message: e.target.value })} />
        </label>
        <label className="lbl">
          For
          <select
            className="inp"
            required={!isSuper}
            value={f.batchId ? `b:${f.batchId}` : isSuper ? f.to : ""}
            onChange={(e) => {
              const v = e.target.value;
              const batchId = v.startsWith("b:") ? v.slice(2) : "";
              setF({ ...f, batchId, to: batchId ? "all" : v, some: !batchId && v === "some", picked: [] });
            }}
          >
            {isSuper ? (
              <optgroup label="Everybody">
                {AUDIENCES.map(([v, t]) => (
                  <option key={v} value={v}>
                    {t}
                  </option>
                ))}
              </optgroup>
            ) : (
              <option value="">Choose a batch…</option>
            )}
            {myBatches.length > 0 && (
              <optgroup label="Batches">
                {myBatches.map((b) => (
                  <option key={b.id} value={`b:${b.id}`}>
                    Batch: {b.name}
                  </option>
                ))}
              </optgroup>
            )}
          </select>
          {!isSuper && <small>{batches.data && !myBatches.length ? "Create a batch first, under Batches." : "Only members of the batch see it."}</small>}
          {isSuper && !f.batchId && ROLES_FOR[f.to] && <small>Goes to the {f.to === "admins" ? "admins and super admins" : "students"} who have an account now.</small>}
        </label>
        <ErrorNote error={batches.error} onRetry={batches.reload} />
        {f.batchId && (
          <div role="radiogroup" aria-label="Who gets it" className="row" style={{ marginTop: 10, gap: 16 }}>
            {[
              [false, "Whole batch"],
              [true, "Selected students"],
            ].map(([some, text]) => (
              <label key={text} className="row" style={{ gap: 8 }}>
                <input type="radio" name="ann-who" checked={f.some === some} onChange={() => setF({ ...f, some })} /> {text}
              </label>
            ))}
          </div>
        )}
        {f.some && <StudentPicker key={f.batchId} batchId={f.batchId} picked={f.picked} onChange={(picked) => setF((x) => ({ ...x, picked }))} />}
        <label className="row" style={{ marginTop: 10, gap: 8 }}>
          <input type="checkbox" checked={f.pinned} onChange={(e) => setF({ ...f, pinned: e.target.checked })} /> Pin to the top
        </label>
        <ErrorNote error={a.err} />
        <button type="submit" className="btn" disabled={!!a.busy || (f.some && !f.picked.length)} style={{ marginTop: 12 }}>
          Publish
        </button>
      </form>
      <section className="panel">
        <h3 className="dash-h">Announcements</h3>
        <ListState state={list} items={itemsOf(list.data)} empty="No announcements">
          {(items) => (
            <ul className="mini">
              {items.map((x) => (
                <li key={x.id}>
                  <div className="mini-row">
                    <span>
                      <b>
                        {x.pinned && "📌 "}
                        {x.title}
                      </b>
                      <small>
                        {x.message} · {x.batchId ? `Batch ${myBatches.find((b) => b.id === x.batchId)?.name || ""}` : x.studentIds?.length ? "" : "Everyone"}
                        {x.studentIds?.length ? ` ${x.studentIds.length} account${x.studentIds.length === 1 ? "" : "s"}` : ""} · <Status value={x.status} />
                      </small>
                    </span>
                    <button type="button" className="linkish" disabled={!!a.busy} onClick={() => confirm(`Delete “${x.title}”?`) && a.run("del", () => del(`/admin/announcements/${x.id}`), list.reload)}>
                      Delete
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </ListState>
      </section>
    </div>
  );
}

export { Batches } from "./BatchesAdmin";

// ---------------------------------------------------------------- Audit log

export function Audit() {
  const [page, setPage] = useState(0);
  const list = useData("/admin/audit-logs", { page, size: 30 });
  return (
    <section className="panel">
      <ListState state={list} items={itemsOf(list.data)} empty="Nothing logged yet">
        {(items) => (
          <ul className="mini">
            {items.map((x) => (
              <li key={x.id}>
                <b className="mono" style={{ fontSize: 13 }}>
                  {x.action}
                </b>
                <small>
                  {x.actorEmail} · {fmtWhen(x.at)}
                  {x.details && ` · ${Object.entries(x.details)
                    .map(([k, v]) => `${k}: ${v}`)
                    .join(", ")}`}
                </small>
              </li>
            ))}
          </ul>
        )}
      </ListState>
      <Pager data={list.data} page={page} setPage={setPage} />
    </section>
  );
}

