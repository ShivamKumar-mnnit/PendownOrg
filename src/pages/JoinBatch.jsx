import { Link, useNavigate, useParams } from "react-router-dom";
import { Page } from "../components/ui";
import { ErrorNote, Loading } from "../components/DataState";
import RequireAuth from "../components/RequireAuth";
import { fmtDay, post, useData } from "../lib/data";
import { useAct } from "../lib/useAct";
import { usePageSEO } from "../lib/seo";

// /join-batch/:code, the link an admin shares. Signed-out visitors sign in first and come back.

export default function JoinBatch() {
  usePageSEO({ title: "Join a batch", description: "Join your batch on Anobyt.", path: "/join-batch", noindex: true });
  return (
    <RequireAuth>
      <Join />
    </RequireAuth>
  );
}

function Join() {
  const { code } = useParams();
  const path = `/batches/join/${encodeURIComponent(code)}`;
  const batch = useData(path);
  const nav = useNavigate();
  const a = useAct();
  const b = batch.data;
  const problems = b && `/problems?batch=${b.id}`;
  return (
    <Page narrow={520}>
      <div className="panel" style={{ textAlign: "center" }}>
        {batch.error ? (
          <>
            <h1 style={{ fontSize: 24, margin: "0 0 8px" }}>This link does not work</h1>
            <ErrorNote error={batch.error} onRetry={batch.reload} />
          </>
        ) : !b ? (
          <Loading />
        ) : (
          <>
            <span className="eyebrow">Batch</span>
            <h1 style={{ fontSize: 26, margin: "6px 0 8px" }}>{b.name}</h1>
            {b.description && <p>{b.description}</p>}
            <p className="note">{[b.schedule, b.startDate && `from ${fmtDay(b.startDate)}`, b.mentorName && `with ${b.mentorName}`].filter(Boolean).join(" · ")}</p>
            <ErrorNote error={a.err} />
            {b.member ? (
              <>
                <p className="note ok">You are in this batch.</p>
                <Link className="btn" to={problems}>
                  See the batch problems
                </Link>
              </>
            ) : (
              <button type="button" className="btn" disabled={!!a.busy} onClick={() => a.run("join", () => post(path), () => nav(problems, { replace: true }))}>
                {a.busy ? "Joining…" : "Join this batch"}
              </button>
            )}
          </>
        )}
      </div>
    </Page>
  );
}
