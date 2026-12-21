import { Fragment, useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { Check, Minus, X } from "lucide-react";
import { Page } from "../components/ui";
import { ErrorNote, Loading } from "../components/DataState";
import { itemsOf, canBuy, money, useData } from "../lib/data";
import { useAccount } from "../lib/account";
import { useTrack } from "../lib/track";
import { buyPlan, quote } from "../lib/payments";
import { usePageSEO } from "../lib/seo";

// Plans and the comparison table come from the data service. Prices are set by the super
// admin; a plan without a price (purchasable: false) shows "Coming soon". Nothing here
// calculates a price: the quote and the checkout come from the server.

const FALLBACK_CATEGORIES = [{ code: "COLLEGE", name: "College Students" }];

export default function Pricing() {
  usePageSEO({
    title: "Pricing: Anobyt Starter, Growth and Elite",
    description: "Compare Anobyt plans for college students, class 11 and 12, JEE and government exam aspirants: assessments, interviews, mentoring, projects and more.",
    path: "/pricing",
  });
  const [params, setParams] = useSearchParams();
  const track = useTrack();
  const cats = useData("/categories");
  const categories = itemsOf(cats.data).filter((c) => c.active !== false);
  const list = categories.length ? categories : FALLBACK_CATEGORIES;
  const category = params.get("for") || track?.category || "COLLEGE";
  const cmp = useData("/plans/compare", { category });
  const [buying, setBuying] = useState(null);

  const plans = cmp.data?.plans || [];
  const groups = useMemo(() => {
    const m = new Map();
    for (const r of cmp.data?.rows || []) {
      const g = r.group || "Features";
      if (!m.has(g)) m.set(g, []);
      m.get(g).push(r);
    }
    return [...m];
  }, [cmp.data]);

  return (
    <Page narrow={1180}>
      <div style={{ textAlign: "center", maxWidth: 720, margin: "0 auto 26px" }}>
        <span className="eyebrow">Pricing</span>
        <h1 style={{ fontSize: 40, margin: "10px 0 8px" }}>Plans that grow with your preparation</h1>
        <p className="note" style={{ fontSize: 16 }}>
          Every plan includes your dashboard, progress tracking and learning resources. Pick who you are to see what each plan gives you.
        </p>
      </div>

      <div className="seg tabs" role="tablist" style={{ display: "flex", flexWrap: "wrap", justifyContent: "center", margin: "0 auto 26px", width: "fit-content", maxWidth: "100%" }}>
        {list.map((c) => (
          <button key={c.code} type="button" role="tab" aria-selected={c.code === category} className={c.code === category ? "on" : ""} onClick={() => setParams({ for: c.code }, { replace: true })}>
            {c.name}
          </button>
        ))}
      </div>

      {cmp.loading && !cmp.data && <Loading text="Loading plans…" />}
      <ErrorNote error={cmp.error} onRetry={cmp.reload} />

      {plans.length > 0 && (
        <div className="cmp-wrap">
          <table className="cmp">
            <thead>
              <tr>
                <th className="cmp-corner">
                  <b>Compare all plans</b>
                  <small>{list.find((c) => c.code === category)?.name || category}</small>
                </th>
                {plans.map((p) => (
                  <th key={p.code} className={p.highlighted ? "hl" : ""}>
                    {p.highlighted && <span className="cmp-pop">Most popular</span>}
                    <b className="cmp-name">{p.name}</b>
                    <small className="cmp-tag">{p.tagline}</small>
                    <PlanPrice plan={p} />
                    <BuyButton plan={p} onBuy={() => setBuying(p)} />
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {groups.map(([group, rows]) => (
                <Fragment key={group}>
                  <tr className="cmp-group">
                    <th colSpan={plans.length + 1}>{group}</th>
                  </tr>
                  {rows.map((r) => (
                    <tr key={r.featureKey}>
                      <th scope="row">{r.name}</th>
                      {plans.map((p) => (
                        <td key={p.code} className={p.highlighted ? "hl" : ""}>
                          <Cell v={r.values?.[p.code]} />
                        </td>
                      ))}
                    </tr>
                  ))}
                </Fragment>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {plans.length > 0 && !plans.some(canBuy) && (
        <p className="note" style={{ textAlign: "center", marginTop: 18 }}>
          Buying plans opens soon. Questions? <Link className="linkish" to="/about">Contact us</Link>.
        </p>
      )}

      {buying && <Checkout plan={buying} category={category} onClose={() => setBuying(null)} />}
    </Page>
  );
}

function PlanPrice({ plan }) {
  if (!canBuy(plan)) return <span className="cmp-price soon">Coming soon</span>;
  const months = plan.durationMonths;
  return (
    <span className="cmp-price">
      {Number(plan.discountPercentage) > 0 && <s>{money(plan.price, plan.currency)}</s>}
      <b>{money(plan.effectivePrice, plan.currency)}</b>
      <small>
        for {months} month{months === 1 ? "" : "s"}
      </small>
    </span>
  );
}

function BuyButton({ plan, onBuy }) {
  const { user } = useAccount();
  const navigate = useNavigate();
  if (!canBuy(plan))
    return (
      <button type="button" className="btn ghost" disabled>
        Coming soon
      </button>
    );
  return (
    <button
      type="button"
      className={`btn${plan.highlighted ? "" : " ghost"}`}
      onClick={() => (user ? onBuy() : navigate(`/login?next=${encodeURIComponent(location.pathname + location.search)}`))}
    >
      Get {plan.name.replace(/^Anobyt /, "")}
    </button>
  );
}

function Cell({ v }) {
  if (!v || v.included === false)
    return (
      <span className="cmp-no" aria-label="Not included">
        <Minus className="h-4 w-4" />
      </span>
    );
  const text = v.display && !/^included$/i.test(v.display) ? v.display : "";
  return (
    <span className="cmp-yes">
      <Check className="h-4 w-4" aria-label="Included" />
      {text && <span>{text}</span>}
    </span>
  );
}

/** Price preview with an optional coupon, then Razorpay. Success only after the server verified it. */
function Checkout({ plan, category, onClose }) {
  const [coupon, setCoupon] = useState("");
  const [q, setQ] = useState(null);
  const [err, setErr] = useState(null);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState("");
  const [done, setDone] = useState("");

  async function preview() {
    setErr(null);
    setBusy(true);
    try {
      setQ(await quote({ plan: plan.code, couponCode: coupon.trim() }));
    } catch (e) {
      setErr(e);
    }
    setBusy(false);
  }
  // First preview without a coupon.
  useEffect(() => {
    let on = true;
    quote({ plan: plan.code }).then(
      (r) => on && setQ(r),
      (e) => on && setErr(e),
    );
    return () => {
      on = false;
    };
  }, [plan.code]);

  async function pay() {
    setErr(null);
    setBusy(true);
    try {
      const r = await buyPlan({ plan: plan.code, categoryCode: category, couponCode: q?.couponCode || coupon.trim() }, setStatus);
      if (r === "paid" || r === "active") setDone("Your plan is active. Welcome aboard!");
      else if (r === "pending") setDone("We received your payment and are still confirming it. Your dashboard updates as soon as it is confirmed.");
      else setStatus("");
    } catch (e) {
      setErr(e);
      setStatus("");
    }
    setBusy(false);
  }

  return (
    <div className="srch-back" onMouseDown={(e) => e.target === e.currentTarget && !busy && onClose()}>
      <div className="srch" role="dialog" aria-modal="true" aria-label={`Buy ${plan.name}`} style={{ padding: 22 }}>
        <div className="row" style={{ justifyContent: "space-between", alignItems: "center" }}>
          <h3 style={{ margin: 0, fontSize: 20 }}>{plan.name}</h3>
          <button type="button" className="icon-btn" onClick={onClose} disabled={busy} aria-label="Close">
            <X className="h-5 w-5" />
          </button>
        </div>
        {done ? (
          <>
            <p className="note ok">{done}</p>
            <Link className="btn" to="/account">
              Go to your dashboard
            </Link>
          </>
        ) : (
          <>
            {!q && !err && <Loading text="Getting your price…" />}
            {q && (
              <dl className="kv" style={{ marginTop: 14 }}>
                <dt>Price</dt>
                <dd>{money(q.price, q.currency)}</dd>
                {Number(q.planDiscount) > 0 && (
                  <>
                    <dt>Plan discount</dt>
                    <dd>− {money(q.planDiscount, q.currency)}</dd>
                  </>
                )}
                {Number(q.couponDiscount) > 0 && (
                  <>
                    <dt>Coupon {q.couponCode}</dt>
                    <dd>− {money(q.couponDiscount, q.currency)}</dd>
                  </>
                )}
                {Number(q.upgradeCredit) > 0 && (
                  <>
                    <dt>Credit from your plan</dt>
                    <dd>− {money(q.upgradeCredit, q.currency)}</dd>
                  </>
                )}
                <dt>
                  <b>Total</b>
                </dt>
                <dd>
                  <b>{money(q.total, q.currency)}</b>
                </dd>
              </dl>
            )}
            <form
              className="row"
              style={{ marginTop: 10 }}
              onSubmit={(e) => {
                e.preventDefault();
                if (coupon.trim()) preview();
              }}
            >
              <input className="inp" style={{ flex: 1 }} value={coupon} onChange={(e) => setCoupon(e.target.value.toUpperCase())} placeholder="Coupon code" aria-label="Coupon code" maxLength={40} />
              <button type="submit" className="btn ghost" disabled={busy || !coupon.trim()}>
                Apply
              </button>
            </form>
            <ErrorNote error={err} />
            {status && <p className="note">{status}</p>}
            <button type="button" className="btn" style={{ width: "100%", marginTop: 14 }} disabled={busy || !q} onClick={pay}>
              {busy && q ? "Please wait…" : q ? `Pay ${money(q.total, q.currency)}` : "Pay"}
            </button>
            <p className="note" style={{ fontSize: 13 }}>
              Payments go through Razorpay. Your plan starts once the payment is confirmed. The receipt is not a GST invoice.
            </p>
          </>
        )}
      </div>
    </div>
  );
}
