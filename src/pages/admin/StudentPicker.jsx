import { useState } from "react";
import { ListState, Pager } from "../../components/DataState";
import { itemsOf, useData } from "../../lib/data";

// Role filter for the super admin's search (GET /admin/students?role=…; no role = everybody).
const ROLE_TABS = [
  ["USER", "Students"],
  ["ADMIN", "Admins"],
  ["SUPER_ADMIN", "Super admins"],
  ["", "All accounts"],
];
const ROLE_TAG = { USER: ["Student", ""], ADMIN: ["Admin", "med"], SUPER_ADMIN: ["Super admin", "prem"] };

/**
 * Choose students one by one. With a batch: its members. Without (super admin): every student, searched on the server.
 * `picked` is a list of { userId, name }.
 */
export default function StudentPicker({ batchId, picked, onChange }) {
  const [q, setQ] = useState("");
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(0);
  const [role, setRole] = useState("USER");
  const list = useData(batchId ? `/admin/batches/${batchId}/members` : "/admin/students", batchId ? undefined : { q: query || undefined, role: role || undefined, page, size: 20 });
  const text = q.trim().toLowerCase();
  const shown = itemsOf(list.data).filter((s) => !batchId || `${s.name || ""} ${s.email || ""}`.toLowerCase().includes(text));
  const ids = new Set(picked.map((s) => s.userId));
  const allShown = shown.length > 0 && shown.every((s) => ids.has(s.userId));
  const without = (students) => picked.filter((p) => !students.some((s) => s.userId === p.userId));
  const add = (students) => [...without(students), ...students.map((s) => ({ userId: s.userId, name: s.name || s.email }))];
  const search = () => {
    setQuery(q.trim());
    setPage(0);
  };
  return (
    <div style={{ marginTop: 8 }}>
      {!batchId && (
        <div className="seg" role="tablist" aria-label="Account type" style={{ marginBottom: 8, flexWrap: "wrap" }}>
          {ROLE_TABS.map(([r, t]) => (
            <button
              key={t}
              type="button"
              role="tab"
              aria-selected={role === r}
              className={role === r ? "on" : ""}
              onClick={() => {
                setRole(r);
                setPage(0);
              }}
            >
              {t}
            </button>
          ))}
        </div>
      )}
      <div className="row" style={{ gap: 8 }}>
        <input
          className="inp"
          style={{ flex: 1 }}
          value={q}
          onChange={(e) => setQ(e.target.value)}
          onKeyDown={(e) => {
            if (e.key !== "Enter") return;
            e.preventDefault(); // would send the announcement
            search();
          }}
          placeholder="Search by name or email"
          aria-label="Search students"
        />
        {!batchId && (
          <button type="button" className="btn ghost sm" onClick={search}>
            Search
          </button>
        )}
      </div>
      <div className="mini-row" style={{ marginTop: 8 }}>
        <small>{picked.length} selected</small>
        <span className="row" style={{ flexDirection: "row", gap: 12 }}>
          <button type="button" className="linkish" disabled={!shown.length} onClick={() => onChange(allShown ? without(shown) : add(shown))}>
            {allShown ? "Unselect these" : batchId ? "Select all" : "Select all on this page"}
          </button>
          {picked.length > 0 && (
            <button type="button" className="linkish" onClick={() => onChange([])}>
              Clear
            </button>
          )}
        </span>
      </div>
      <ListState state={list} items={shown} empty={batchId || role === "USER" ? "No students found" : "No accounts found"}>
        {(items) => (
          <ul className="mini batch-people">
            {items.map((s) => (
              <li key={s.userId}>
                <label className="row" style={{ gap: 10, flexWrap: "nowrap", cursor: "pointer" }}>
                  <input type="checkbox" checked={ids.has(s.userId)} onChange={(e) => onChange(e.target.checked ? add([s]) : without([s]))} />
                  <span style={{ minWidth: 0, overflowWrap: "anywhere" }}>
                    <b>{s.name || s.email}</b>
                    {ROLE_TAG[s.role] && (
                      <span className={`tag ${ROLE_TAG[s.role][1]}`} style={{ marginLeft: 6 }}>
                        {ROLE_TAG[s.role][0]}
                      </span>
                    )}
                    <br />
                    <small>{s.email}</small>
                  </span>
                </label>
              </li>
            ))}
          </ul>
        )}
      </ListState>
      {!batchId && <Pager data={list.data} page={page} setPage={setPage} />}
    </div>
  );
}
