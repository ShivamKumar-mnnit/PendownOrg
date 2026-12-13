import { Fragment, useState } from "react";
import { Link } from "react-router-dom";
import { Send } from "lucide-react";
import { REQUEST_KINDS, useRequests } from "../lib/profile";
import { buildAdminWaLink } from "../lib/whatsapp";
import { fmtDay } from "../lib/data";

/** Requests this person has sent (school workshop bookings, …), newest first. */
export default function MyRequests({ user }) {
  const reqs = useRequests(user);
  const [open, setOpen] = useState(null);
  return (
    <div className="panel">
      <h3 style={{ fontSize: 19, display: "flex", gap: 8, alignItems: "center" }}>
        <Send className="h-5 w-5" /> Your requests
      </h3>
      {!reqs.length ? (
        <div className="empty" style={{ marginTop: 14 }}>
          <b>No requests yet</b>
          <span>
            Booking a workshop? Send a request from the <Link className="linkish" to="/junior#book-workshop">school</Link>, <Link className="linkish" to="/colleges#book-workshop">college</Link> or <Link className="linkish" to="/government-exams#book-workshop">government exam</Link> page and it shows up here.
          </span>
        </div>
      ) : (
        <ul className="req-list">
          {reqs.map((r) => (
            <li key={r.id}>
              <button type="button" className="req-head" onClick={() => setOpen(open === r.id ? null : r.id)} aria-expanded={open === r.id}>
                <span>
                  <b>{r.title}</b>
                  <small>
                    {REQUEST_KINDS[r.kind] || "Request"} · {fmtDay(r.createdAt)}
                  </small>
                </span>
                <span className="req-status">Sent on WhatsApp</span>
              </button>
              {open === r.id && (
                <div className="req-body">
                  <dl className="kv">
                    {Object.entries(r.data)
                      .filter(([, v]) => v)
                      .map(([k, v]) => (
                        <Fragment key={k}>
                          <dt style={{ textTransform: "capitalize" }}>{k}</dt>
                          <dd>{v}</dd>
                        </Fragment>
                      ))}
                  </dl>
                  <a className="btn ghost" style={{ marginTop: 12 }} href={buildAdminWaLink(`Hi Anobyt! Following up on my request: ${r.title} (sent ${fmtDay(r.createdAt)}).`)} target="_blank" rel="noopener noreferrer">
                    Follow up on WhatsApp
                  </a>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
