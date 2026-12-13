import { Link } from "react-router-dom";

// Loading, empty and error states for pages that read the data service (src/lib/data.js).

export const Loading = ({ text = "Loading…" }) => <p className="note">{text}</p>;

export function Empty({ title, children }) {
  return (
    <div className="empty" style={{ margin: 0 }}>
      <b>{title}</b>
      {children && <span>{children}</span>}
    </div>
  );
}

/** Shows a DataError the way the frontend task asks: plan button, coming soon, sign in, retry. */
export function ErrorNote({ error, onRetry }) {
  if (!error) return null;
  if (error.comingSoon)
    return (
      <p className="note">
        <span className="tag prem">Coming soon</span> {error.message}
      </p>
    );
  return (
    <div className="note bad" role="alert" style={{ display: "flex", flexWrap: "wrap", gap: 10, alignItems: "center" }}>
      <span>{error.message}</span>
      {error.needsPlan && (
        <Link className="btn ghost" to="/pricing" style={{ padding: "6px 12px" }}>
          See plans
        </Link>
      )}
      {error.status === 401 && (
        <Link className="btn ghost" to={`/login?next=${encodeURIComponent(location.pathname + location.search)}`} style={{ padding: "6px 12px" }}>
          Sign in
        </Link>
      )}
      {onRetry && !error.needsPlan && error.status !== 401 && error.status !== 403 && (
        <button type="button" className="linkish" onClick={onRetry}>
          Try again
        </button>
      )}
    </div>
  );
}

/** Renders loading / error / empty around a list. `children(items)` renders the list. */
export function ListState({ state, items, empty, emptyText, children }) {
  if (state.loading && !state.data) return <Loading />;
  if (state.error) return <ErrorNote error={state.error} onRetry={state.reload} />;
  if (!items?.length) return <Empty title={empty}>{emptyText}</Empty>;
  return children(items);
}

/** Status pill for PENDING / APPROVED / PAID / … */
export function Status({ value }) {
  const v = String(value || "");
  const tone = /APPROVED|PAID|ACTIVE|DONE|ACCEPTED|PUBLISHED|COMPLETED|REVIEWED|ANSWERED|RESOLVED|OPEN/.test(v)
    ? "free"
    : /REJECTED|FAILED|CANCEL|EXPIRED|REFUND|WRONG|ERROR|NO_SHOW|SUSPENDED/.test(v)
      ? "adv"
      : /PENDING|QUEUED|RUNNING|REVIEW|CREATED|BOOKED|REQUESTED|IN_PROGRESS|SUBMITTED/.test(v)
        ? "med"
        : "draft";
  return <span className={`tag ${tone}`}>{v.charAt(0) + v.slice(1).toLowerCase().replace(/_/g, " ")}</span>;
}

/** Newer / older buttons for a paged list ({ page, totalPages }). */
export function Pager({ data: d, page, setPage }) {
  if (!d || !(d.totalPages > 1)) return null;
  return (
    <div className="row" style={{ justifyContent: "center", marginTop: 12 }}>
      <button type="button" className="btn ghost sm" disabled={page <= 0} onClick={() => setPage(page - 1)}>
        Newer
      </button>
      <span className="note" style={{ margin: 0 }}>
        Page {page + 1} of {d.totalPages}
      </span>
      <button type="button" className="btn ghost sm" disabled={page + 1 >= d.totalPages} onClick={() => setPage(page + 1)}>
        Older
      </button>
    </div>
  );
}
