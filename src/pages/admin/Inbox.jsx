import { useState } from "react";
import { Check, Download, Mail, Phone, RotateCcw, Trash2 } from "lucide-react";
import { deleteLead, listLeads, updateLead } from "../../lib/contentApi";
import { normalizePhone } from "../../lib/contact";
import { Gate, SectionTop } from "./shared";
import { downloadCsv, fmtDate, useAdminData } from "./adminUtils";

const KINDS = { booking: "Booking", college: "College", premium: "Premium", contact: "Contact", school: "School", govt: "Govt exams" };
const DATA_LABELS = { sessionType: "Session", domain: "Domain", company: "Company", resume: "Resume", college: "College", students: "Students", file: "File", rows: "Rows in file", course: "Course", school: "School", city: "City", role: "Role", classes: "Classes", topic: "Topic", mode: "Where", when: "When", message: "Message", exams: "Exams", model: "Model" };

export default function Inbox() {
  const state = useAdminData(listLeads);
  const [kind, setKind] = useState("all");
  const [status, setStatus] = useState("new");
  const [msg, setMsg] = useState("");
  const leads = state.data || [];
  const shown = leads.filter((l) => (kind === "all" || l.kind === kind) && (status === "all" || l.status === status));
  const newCount = leads.filter((l) => l.status === "new").length;

  async function act(fn) {
    try {
      await fn();
      state.reload();
    } catch (e) {
      setMsg(e.message);
    }
  }

  function exportCsv() {
    downloadCsv(
      [["Date", "Type", "Name", "Phone", "Email", "Details", "Status"]].concat(
        shown.map((l) => [fmtDate(l.createdAt), KINDS[l.kind], l.name, l.phone, l.email, Object.entries(l.data).map(([k, v]) => `${DATA_LABELS[k] || k}: ${v}`).join("; "), l.status]),
      ),
      "anobyt-inbox.csv",
    );
  }

  return (
    <div>
      <SectionTop title={`Inbox${newCount ? ` (${newCount} new)` : ""}`} text="Bookings and contact requests from the website, also e-mailed to the team. College onboarding requests are in the College requests tab.">
        <button type="button" className="btn ghost" onClick={exportCsv} disabled={!shown.length}>
          <Download className="h-4 w-4" /> Export CSV
        </button>
      </SectionTop>
      <Gate state={state}>
        <div className="row" style={{ marginBottom: 16, gap: 8 }}>
          {[["all", "All"], ...Object.entries(KINDS)].map(([k, v]) => (
            <button key={k} type="button" className={`chip ${kind === k ? "on" : ""}`} onClick={() => setKind(k)}>
              {v}
            </button>
          ))}
          <span style={{ flex: 1 }} />
          <select className="inp" value={status} onChange={(e) => setStatus(e.target.value)} style={{ width: "auto" }} aria-label="Status">
            <option value="new">New</option>
            <option value="done">Handled</option>
            <option value="all">All</option>
          </select>
        </div>
        {msg && <p className="note ok">{msg}</p>}
        {!shown.length && (
          <div className="empty">
            <b>Nothing here</b>
            <span>New bookings will appear here.</span>
          </div>
        )}
        <div className="tlist">
          {shown.map((l) => {
            const digits = normalizePhone(l.phone);
            return (
              <div className="trow" key={l.id}>
                <div className="tinfo">
                  <div className="row" style={{ gap: 8 }}>
                    <span className="tag">{KINDS[l.kind]}</span>
                    {l.status === "done" && <span className="tag free">Handled</span>}
                    <small>{fmtDate(l.createdAt)}</small>
                  </div>
                  <b>{l.name || "No name"}</b>
                  <small>
                    {[l.phone, l.email].filter(Boolean).join(" · ")}
                    {Object.entries(l.data)
                      .filter(([, v]) => v !== "")
                      .map(([k, v]) => ` · ${DATA_LABELS[k] || k}: ${v}`)
                      .join("")}
                  </small>
                </div>
                <div className="tact">
                  {l.email && (
                    <a className="ib" title="Reply by e-mail" href={`mailto:${l.email}?subject=${encodeURIComponent("Anobyt")}`}>
                      <Mail className="h-4 w-4" />
                    </a>
                  )}
                  {digits.length >= 12 && (
                    <a className="ib" title="Call" href={`tel:+${digits}`}>
                      <Phone className="h-4 w-4" />
                    </a>
                  )}
                  <button type="button" className="ib" title={l.status === "new" ? "Mark handled" : "Mark as new"} onClick={() => act(() => updateLead(l.id, { status: l.status === "new" ? "done" : "new" }))}>
                    {l.status === "new" ? <Check className="h-4 w-4" /> : <RotateCcw className="h-4 w-4" />}
                  </button>
                  <button type="button" className="ib danger" title="Delete" onClick={() => confirm("Delete this entry?") && act(() => deleteLead(l.id))}>
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </Gate>
    </div>
  );
}
