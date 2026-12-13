import { useState } from "react";
import { ErrorNote, ListState, Status } from "../../components/DataState";
import { data, del, fmtDay, itemsOf, label, post, put, useData } from "../../lib/data";
import { useAct } from "../../lib/useAct";

// Batches: create, share a join link, add students by email or Excel. Problems for a batch are
// added under Problems. A batch belongs to one admin (adminEmail, the admin who created it); only
// the super admin sees all batches and can hand one over. A CLOSED batch is private: students cannot join it from the public list.

export function Batches({ me }) {
  const isSuper = me.role === "SUPERADMIN";
  const list = useData("/admin/batches", { size: 100 });
  const [adding, setAdding] = useState(false);
  const [open, setOpen] = useState(null);
  return (
    <section className="panel">
      <div className="row" style={{ justifyContent: "space-between", marginBottom: 12 }}>
        <p className="note" style={{ margin: 0 }}>{isSuper ? "All batches. Only members of a batch see its problems." : "Your batches. Only their members see the problems you add."}</p>
        <button type="button" className="btn sm" onClick={() => setAdding(!adding)}>
          {adding ? "Cancel" : "+ Create a batch"}
        </button>
      </div>
      {adding && <BatchForm onDone={(b) => (setAdding(false), setOpen(b.id), list.reload())} />}
      <ListState state={list} items={itemsOf(list.data)} empty="No batches yet">
        {(items) => (
          <ul className="mini">
            {items.map((b) => (
              <li key={b.id}>
                <div className="mini-row">
                  <span>
                    <b>{b.name}</b>
                    <small>
                      {[label(b.categoryCode), b.schedule, `from ${fmtDay(b.startDate)}`, `${b.memberCount}/${b.capacity} seats`].filter(Boolean).join(" · ")} ·{" "}
                      {b.status === "CLOSED" ? <span className="tag">Private</span> : <Status value={b.status} />}
                      {isSuper && ` · admin: ${b.adminEmail || "nobody"}`}
                    </small>
                  </span>
                  <button type="button" className="btn ghost sm" onClick={() => setOpen(open === b.id ? null : b.id)}>
                    {open === b.id ? "Close" : "Manage"}
                  </button>
                </div>
                {open === b.id && <Manage b={b} isSuper={isSuper} onChange={list.reload} />}
              </li>
            ))}
          </ul>
        )}
      </ListState>
    </section>
  );
}

function BatchForm({ onDone }) {
  const cats = useData("/categories");
  const [f, setF] = useState({ name: "", description: "", categoryCode: "", startDate: new Date().toLocaleDateString("en-CA"), capacity: 100, schedule: "", status: "CLOSED" });
  const a = useAct();
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const save = (e) => {
    e.preventDefault();
    const body = { ...f, capacity: Number(f.capacity), description: f.description.trim() || undefined, schedule: f.schedule.trim() || undefined };
    a.run("save", () => post("/admin/batches", body), onDone);
  };
  return (
    <form className="work-form" style={{ marginBottom: 14 }} onSubmit={save}>
      <div className="two">
        <label className="lbl">
          Name
          <input className="inp" value={f.name} onChange={set("name")} required maxLength={150} placeholder="CSE 2027" />
        </label>
        <label className="lbl">
          Category
          <select className="inp" value={f.categoryCode} onChange={set("categoryCode")} required>
            <option value="">Choose…</option>
            {itemsOf(cats.data).map((c) => (
              <option key={c.code} value={c.code}>
                {c.name}
              </option>
            ))}
          </select>
        </label>
        <label className="lbl">
          Start date
          <input className="inp" type="date" value={f.startDate} onChange={set("startDate")} required />
        </label>
        <label className="lbl">
          Seats
          <input className="inp" type="number" min={2} max={1000} value={f.capacity} onChange={set("capacity")} required />
        </label>
        <label className="lbl">
          Schedule (optional)
          <input className="inp" value={f.schedule} onChange={set("schedule")} maxLength={200} placeholder="Mon, Wed, Fri 7-8 PM" />
        </label>
        <label className="lbl">
          Who can join
          <select className="inp" value={f.status} onChange={set("status")}>
            <option value="CLOSED">Private: only by link, email or Excel</option>
            <option value="OPEN">Open: every student can join</option>
          </select>
        </label>
      </div>
      <label className="lbl">
        Description (optional)
        <textarea className="inp" rows={2} value={f.description} onChange={set("description")} maxLength={1000} />
      </label>
      <ErrorNote error={a.err || cats.error} />
      <button type="submit" className="btn sm" disabled={!!a.busy}>
        {a.busy ? "Creating…" : "Create batch"}
      </button>
    </form>
  );
}

const RESULT = [
  ["added", "Added", "ok"],
  ["invited", "Added; they join when they sign in with this email", "ok"],
  ["alreadyInBatch", "Already in this batch", ""],
  ["notOnPlatform", "Not on Anobyt yet, not added (use Excel to add them anyway)", "bad"],
  ["invalid", "Not a valid email", "bad"],
  ["noSeat", "No seat left", "bad"],
];

function Manage({ b, isSuper, onChange }) {
  const base = `/admin/batches/${b.id}`;
  const members = useData(`${base}/members`);
  const invites = useData(`${base}/invites`);
  const [emails, setEmails] = useState("");
  const [owner, setOwner] = useState(b.adminEmail || "");
  const [result, setResult] = useState(null);
  const [copied, setCopied] = useState(false);
  const a = useAct();
  const link = b.joinCode && `${window.location.origin}/join-batch/${b.joinCode}`;
  const active = b.status === "OPEN" || b.status === "CLOSED";
  const list = emails.split(/[\s,;]+/).filter(Boolean);

  const refresh = () => {
    members.reload();
    invites.reload();
    onChange();
  };
  const newLink = () => a.run("link", () => post(`${base}/join-link`), onChange);
  const removeLink = () => a.run("link", () => del(`${base}/join-link`), onChange);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      /* the link can still be selected in the field */
    }
  };
  const addEmails = () => {
    setResult(null);
    a.run("emails", () => post(`${base}/members/emails`, { emails: list }), (r) => {
      setResult(r);
      setEmails("");
      refresh();
    });
  };
  const upload = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const form = new FormData();
    form.append("file", file);
    e.target.value = ""; // so the same file can be chosen again
    setResult(null);
    a.run("file", () => data(`${base}/members/import`, { method: "POST", form }), (r) => {
      setResult(r);
      refresh();
    });
  };
  const remove = (path) => a.run("remove", () => del(path), refresh);

  return (
    <div className="work-form">
      <ErrorNote error={a.err} />
      {isSuper && (
        <>
          <label className="lbl">
            Admin of this batch
            <small>Email of the admin account. Empty: only the super admin sees this batch.</small>
            <input className="inp" type="email" value={owner} onChange={(e) => setOwner(e.target.value)} placeholder="admin@example.com" />
          </label>
          <button type="button" className="btn sm" disabled={!!a.busy || owner.trim().toLowerCase() === (b.adminEmail || "")} onClick={() => a.run("owner", () => put(base, { ...b, adminEmail: owner.trim() || undefined }), onChange)}>
            {a.busy === "owner" ? "Saving…" : "Save admin"}
          </button>
        </>
      )}
      {active && (
        <>
          <b>Join link</b>
          {link ? (
            <>
              <input className="inp mono" readOnly value={link} onFocus={(e) => e.target.select()} aria-label="Join link" />
              <div className="row">
                <button type="button" className="btn sm" onClick={copy}>
                  {copied ? "Copied" : "Copy link"}
                </button>
                <button type="button" className="btn ghost sm" disabled={!!a.busy} onClick={() => confirm("Make a new link? The old one stops working.") && newLink()}>
                  New link
                </button>
                <button type="button" className="btn ghost sm" disabled={!!a.busy} onClick={() => confirm("Remove the link? Nobody can join with it any more.") && removeLink()}>
                  Remove link
                </button>
              </div>
            </>
          ) : (
            <button type="button" className="btn sm" disabled={!!a.busy} onClick={newLink}>
              Create join link
            </button>
          )}

          <label className="lbl">
            Add by email
            <small>People who already use Anobyt. Separate emails with a comma, a space or a new line.</small>
            <textarea className="inp" rows={3} value={emails} onChange={(e) => setEmails(e.target.value)} placeholder="a@example.com, b@example.com" />
          </label>
          <button type="button" className="btn sm" disabled={!!a.busy || !list.length} onClick={addEmails}>
            {a.busy === "emails" ? "Adding…" : list.length ? `Add ${list.length} by email` : "Add by email"}
          </button>

          <label className="lbl">
            Add by Excel
            <small>.xlsx or .csv with an “Email” column. Everyone is added, also people without an account yet.</small>
            <input className="inp" type="file" accept=".xlsx,.csv" disabled={!!a.busy} onChange={upload} />
          </label>
          {a.busy === "file" && <p className="note">Reading the file…</p>}
          {result && (
            <div role="status">
              {RESULT.filter(([k]) => result[k]?.length).map(([k, text, tone]) => (
                <p key={k} className={`note ${tone}`} style={{ margin: "2px 0" }}>
                  {text}: <b>{result[k].length}</b> ({result[k].slice(0, 10).join(", ")}
                  {result[k].length > 10 ? ", …" : ""})
                </p>
              ))}
            </div>
          )}
        </>
      )}

      <b>Members</b>
      <ListState state={members} items={itemsOf(members.data)} empty="No members yet">
        {(items) => (
          <ul className="mini batch-people">
            {items.map((m) => (
              <li key={m.id} className="mini-row">
                <small>
                  {m.name} · {m.email} · joined {fmtDay(m.createdAt)}
                </small>
                <button type="button" className="linkish" disabled={!!a.busy} onClick={() => confirm(`Remove ${m.name || m.email} from this batch?`) && remove(`${base}/members/${encodeURIComponent(m.userId)}`)}>
                  Remove
                </button>
              </li>
            ))}
          </ul>
        )}
      </ListState>
      {itemsOf(invites.data).length > 0 && (
        <>
          <b>Not signed in yet</b>
          <ul className="mini batch-people">
            {itemsOf(invites.data).map((i) => (
              <li key={i.id} className="mini-row">
                <small>{i.email}</small>
                <button type="button" className="linkish" disabled={!!a.busy} onClick={() => remove(`${base}/invites/${i.id}`)}>
                  Remove
                </button>
              </li>
            ))}
          </ul>
        </>
      )}
      <ErrorNote error={invites.error} onRetry={invites.reload} />
      {active && (
        <button type="button" className="linkish" disabled={!!a.busy} onClick={() => a.run("status", () => put(base, { ...b, status: b.status === "OPEN" ? "CLOSED" : "OPEN" }), onChange)}>
          {b.status === "OPEN" ? "Make private" : "Open for every student"}
        </button>
      )}
    </div>
  );
}
