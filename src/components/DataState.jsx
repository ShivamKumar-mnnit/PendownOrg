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

/** Page numbers to show: always the first and last page and the pages around the current one, with gaps ("…"). */
function pageList(page, total) {
  const pages = new Set([0, total - 1, page - 1, page, page + 1]);
  if (page < 3) [1, 2, 3].forEach((p) => pages.add(p));
  if (page > total - 4) [total - 2, total - 3, total - 4].forEach((p) => pages.add(p));
  const sorted = [...pages].filter((p) => p >= 0 && p < total).sort((a, b) => a - b);
  const out = [];
  sorted.forEach((p, i) => {
    if (i && p - sorted[i - 1] > 1) out.push(p - sorted[i - 1] === 2 ? p - 1 : `gap${p}`);
    out.push(p);
  });
  return out;
}

/**
 * Pagination for a paged list ({ page, totalPages, totalItems }): < and > arrows, page numbers with the current
 * page highlighted, and, when setSize is given, a "per page" choice.
 */
export function Pager({ data: d, page, setPage, size, setSize, sizes = [20, 50, 100] }) {
  const total = d?.totalPages || 0;
  const showSize = setSize && d && d.totalItems > sizes[0];
  if (!d || (total <= 1 && !showSize)) return null;
  const go = (p) => {
    setPage(p);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };
  const first = page * (size || d.size) + 1;
  const last = Math.min(d.totalItems, first + (size || d.size) - 1);
  return (
    <nav className="pager" aria-label="Pages">
      {total > 1 && (
        <div className="pager-pages">
          <button type="button" className="pager-btn" disabled={page <= 0} onClick={() => go(page - 1)} aria-label="Previous page" title="Previous page">
            &lt;
          </button>
          {pageList(page, total).map((p) =>
            typeof p === "string" ? (
              <span key={p} className="pager-gap" aria-hidden="true">
                …
              </span>
            ) : (
              <button
                key={p}
                type="button"
                className={`pager-btn${p === page ? " on" : ""}`}
                aria-current={p === page ? "page" : undefined}
                aria-label={`Page ${p + 1}`}
                onClick={() => p !== page && go(p)}
              >
                {p + 1}
              </button>
            ),
          )}
          <button type="button" className="pager-btn" disabled={page + 1 >= total} onClick={() => go(page + 1)} aria-label="Next page" title="Next page">
            &gt;
          </button>
        </div>
      )}
      <div className="pager-info note">
        {d.totalItems > 0 && (
          <span>
            {first}–{last} of {d.totalItems} · page {page + 1} of {Math.max(total, 1)}
          </span>
        )}
        {showSize && (
          <label className="pager-size">
            Per page
            <select
              className="inp"
              value={size}
              onChange={(e) => {
                setSize(Number(e.target.value));
                setPage(0);
              }}
            >
              {sizes.map((n) => (
                <option key={n} value={n}>
                  {n}
                </option>
              ))}
            </select>
          </label>
        )}
      </div>
    </nav>
  );
}
