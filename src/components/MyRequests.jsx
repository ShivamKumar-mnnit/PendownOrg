import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Send } from "lucide-react";
import { fmtDay, itemsOf, label, post, useData } from "../lib/data";
import { ErrorNote, ListState, Pager } from "./DataState";
import { useAct } from "../lib/useAct";

const STATUS = {
  PENDING: { cls: "pending", text: "Pending" },
  APPROVED: { cls: "approved", text: "Approved" },
  REJECTED: { cls: "rejected", text: "Not approved" },
  WITHDRAWN: { cls: "withdrawn", text: "Withdrawn" },
};

export function RequestBadge({ status }) {
  const s = STATUS[status] || { cls: "withdrawn", text: label(status) };
  return <span className={`req-badge ${s.cls}`}>{s.text}</span>;
}

/**
 * Requests this person sent (workshop and session bookings, …), newest first, from the data
 * service. The super admin approves or rejects them in the admin portal; approval also e-mails them.
 */
export default function MyRequests() {
  const [page, setPage] = useState(0);
  const list = useData("/requests/my-requests", { page, size: 10 });
  const [open, setOpen] = useState(null);
  const a = useAct();
  // Opened from a "See my requests" link: scroll here once loaded.
  useEffect(() => {
    if (window.location.hash === "#requests" && list.data) document.getElementById("requests")?.scrollIntoView({ block: "start" });
  }, [list.data]);
  const withdraw = (r) => confirm(`Withdraw “${r.title}”?`) && a.run(r.id, () => post(`/requests/${r.id}/withdraw`), list.reload);

  return (
    <div className="panel" id="requests" style={{ scrollMarginTop: 90 }}>
      <h3 style={{ fontSize: 19, display: "flex", gap: 8, alignItems: "center" }}>
        <Send className="h-5 w-5" /> Your requests
      </h3>
      <ErrorNote error={a.err} />
      <ListState
        state={list}
        items={itemsOf(list.data)}
        empty="No requests yet"
        emptyText={
          <>
            Booking a workshop or a session? Send it from the <Link className="linkish" to="/junior#book-workshop">school</Link>,{" "}
            <Link className="linkish" to="/colleges#book-workshop">college</Link> or <Link className="linkish" to="/book">booking</Link> page and it shows up here with its status.
          </>
        }
      >
        {(items) => (
          <ul className="req-list">
            {items.map((r) => (
              <li key={r.id}>
                <button type="button" className="req-head" onClick={() => setOpen(open === r.id ? null : r.id)} aria-expanded={open === r.id}>
                  <span>
                    <b>{r.title}</b>
                    <small>
                      Sent {fmtDay(r.createdAt)}
                      {r.decidedAt && r.status !== "WITHDRAWN" ? ` · answered ${fmtDay(r.decidedAt)}` : ""}
                    </small>
                  </span>
                  <RequestBadge status={r.status} />
                </button>
                {open === r.id && (
                  <div className="req-body">
                    {r.response && (
                      <p className="req-answer">
                        <b>Anobyt team:</b> {r.response}
                      </p>
                    )}
                    {r.status === "PENDING" && <p className="note" style={{ marginTop: 0 }}>Waiting for the Anobyt team. You'll get an e-mail when it's approved.</p>}
                    {r.status === "APPROVED" && <p className="note" style={{ marginTop: 0 }}>Approved. We've e-mailed you about the next steps.</p>}
                    {r.description && <p style={{ whiteSpace: "pre-line", margin: 0, fontSize: 14 }}>{r.description}</p>}
                    {r.status === "PENDING" && (
                      <button type="button" className="btn ghost sm" style={{ marginTop: 12 }} disabled={!!a.busy} onClick={() => withdraw(r)}>
                        {a.busy === r.id ? "…" : "Withdraw"}
                      </button>
                    )}
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}
      </ListState>
      <Pager data={list.data} page={page} setPage={setPage} />
    </div>
  );
}
