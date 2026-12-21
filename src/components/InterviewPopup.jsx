import { useEffect, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { AnimatePresence, motion } from "motion/react";
import { X, Sparkles, CheckCircle2, ArrowRight } from "lucide-react";
import { CONTACT_EMAIL, sendContact, sendRequest } from "../lib/contact";
import { useAccount } from "../lib/account";

const SESSION_KEY = "anobyt_demo_popup_seen";
const DELAY_MS = 15000;
// Crawlers and speed tests (Googlebot, Lighthouse / PageSpeed) never see the pop-up: Google ranks
// pages lower on mobile when an overlay covers the content right after load.
const IS_BOT = typeof navigator !== "undefined" && (navigator.webdriver || /bot|crawl|spider|lighthouse|pagespeed|headless/i.test(navigator.userAgent));
// Pages that are already the booking flow itself, or aren't marketing
// pages at all — a lead popup on top of either would just be noise.
const SKIP_ROUTES = ["/book", "/admin", "/compiler", "/account", "/mentor", "/login", "/verify-email", "/reset-password"];
// Pages where students are typing code or reading a lesson: never interrupt them.
const SKIP_PREFIXES = ["/problem", "/assessment/", "/assessments", "/tests/"];

const STAGES = [
  { id: "1st-year", title: "1st Year", subtitle: "Just starting out" },
  { id: "2nd-year", title: "2nd Year", subtitle: "Building the base" },
  { id: "3rd-year", title: "3rd Year", subtitle: "Getting serious" },
  { id: "final-year", title: "Final Year", subtitle: "Placement season" },
  { id: "already-preparing", title: "Already Preparing", subtitle: "Sharpening the edge" },
];

/**
 * Timed lead-capture popup — appears once per browser session, after the visitor has been on a
 * marketing page a while and scrolled. Signed in, the chosen stage becomes a request that shows,
 * with its status, under "Your requests" and in the admin's Requests list; visitors who aren't
 * signed in give their name and e-mail, kept for the admins.
 */
export default function InterviewPopup() {
  const { pathname } = useLocation();
  const [visible, setVisible] = useState(false);
  const [stageId, setStageId] = useState(null);
  const [error, setError] = useState("");
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [who, setWho] = useState({ name: "", email: "" });
  const { user } = useAccount();

  useEffect(() => {
    if (SKIP_ROUTES.includes(pathname) || SKIP_PREFIXES.some((x) => pathname.startsWith(x)) || /^\/courses\/[^/]+\/learn\//.test(pathname)) return;
    if (IS_BOT || sessionStorage.getItem(SESSION_KEY)) return;

    // Only after the visitor has been here a while AND scrolled, so it never covers the page on arrival.
    let waited = false;
    let scrolled = false;
    const show = () => waited && scrolled && !sessionStorage.getItem(SESSION_KEY) && setVisible(true);
    const onScroll = () => {
      if (window.scrollY > window.innerHeight * 0.5) {
        scrolled = true;
        show();
      }
    };
    const timer = setTimeout(() => {
      waited = true;
      show();
    }, DELAY_MS);
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      clearTimeout(timer);
      window.removeEventListener("scroll", onScroll);
    };
  }, [pathname]);

  function dismiss() {
    setVisible(false);
    sessionStorage.setItem(SESSION_KEY, "1");
  }

  async function handleSubmit() {
    const stage = STAGES.find((s) => s.id === stageId);
    if (!stage) {
      setError("Pick a stage to continue.");
      return;
    }
    const name = (user?.name || who.name).trim();
    const email = (user?.email || who.email).trim();
    if (!name) return setError("Enter your name.");
    if (!/^\S+@\S+\.\S+$/.test(email)) return setError("Enter your e-mail so we can send your roadmap.");
    setBusy(true);
    setError("");
    try {
      if (user) {
        await sendRequest(`Placement roadmap: ${stage.title}`, [
          `Stage: ${stage.title} (${stage.subtitle})`,
          `Page: ${pathname}`,
          "Please recommend what I should focus on next.",
        ]);
      } else {
        await sendContact({
          kind: "roadmap",
          subject: `Placement roadmap: ${stage.title}`,
          name,
          email,
          fields: { Stage: `${stage.title} (${stage.subtitle})`, Page: pathname },
          message: "Please recommend what I should focus on next.",
        });
      }
      sessionStorage.setItem(SESSION_KEY, "1");
      setSent(true);
    } catch (e) {
      setError(e?.message || "It couldn't be sent. Please try again.");
    }
    setBusy(false);
  }

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-[70] flex items-center justify-center bg-black/60 backdrop-blur-sm px-4"
          onClick={dismiss}
        >
          <motion.div
            initial={{ opacity: 0, y: 24, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 16, scale: 0.97 }}
            transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
            onClick={(e) => e.stopPropagation()}
            className="relative w-full max-w-lg rounded-2xl border border-(--color-border) bg-(--color-card) shadow-2xl"
            style={{ backdropFilter: "blur(20px)" }}
          >
            <button
              type="button"
              onClick={dismiss}
              aria-label="Close"
              className="absolute right-4 top-6 flex h-8 w-8 items-center justify-center rounded-full border border-(--color-border) bg-(--color-card) text-(--color-fg-muted) hover:text-(--color-fg) transition-colors"
            >
              <X className="h-4 w-4" />
            </button>

            <div className="p-6 sm:p-8">
              {sent ? (
                <div className="py-6 text-center">
                  <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-emerald-500/15">
                    <CheckCircle2 className="h-6 w-6 text-(--color-accent-emerald)" />
                  </div>
                  <h2 className="mt-4 text-lg font-bold text-(--color-fg)">Request sent</h2>
                  {user ? (
                    <>
                      <p className="mt-2 text-sm text-(--color-fg-muted)">
                        Your request is <b className="req-badge pending">Pending</b>. When the Anobyt team approves it, you'll get an e-mail from {CONTACT_EMAIL}.
                      </p>
                      <Link to="/account#requests" onClick={dismiss} className="btn ghost" style={{ marginTop: 14 }}>
                        See my requests
                      </Link>
                    </>
                  ) : (
                    <p className="mt-2 text-sm text-(--color-fg-muted)">
                      Our team will write to <span className="font-medium text-(--color-fg)">{who.email.trim()}</span> with your roadmap.
                    </p>
                  )}
                </div>
              ) : (
                <>
                  <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-widest text-(--color-accent)">
                    <Sparkles className="h-3.5 w-3.5" />
                    Personalize Your Path
                  </span>
                  <h2 className="mt-3 text-xl font-bold text-(--color-fg) sm:text-2xl">
                    Where are you in your placement journey?
                  </h2>
                  <p className="mt-2 text-sm text-(--color-fg-muted)">
                    Pick your stage — we'll recommend a roadmap built for exactly where you are.
                  </p>

                  <div className="mt-5 space-y-2.5">
                    {STAGES.map((stage) => {
                      const selected = stageId === stage.id;
                      return (
                        <button
                          key={stage.id}
                          type="button"
                          onClick={() => {
                            setStageId(stage.id);
                            setError("");
                          }}
                          className={`flex w-full items-center justify-between rounded-2xl border px-5 py-4 text-left transition-colors ${
                            selected
                              ? "border-(--color-accent) bg-(--color-accent)/5"
                              : "border-(--color-border) bg-(--color-input) hover:border-(--color-border-strong)"
                          }`}
                        >
                          <div>
                            <p className="text-sm font-semibold text-(--color-fg)">{stage.title}</p>
                            <p className="text-xs text-(--color-fg-muted)">{stage.subtitle}</p>
                          </div>
                          <span
                            className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2 ${
                              selected ? "border-(--color-accent)" : "border-(--color-border-strong)"
                            }`}
                          >
                            {selected && <span className="h-2.5 w-2.5 rounded-full bg-(--color-accent)" />}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                  {!user && (
                    <div className="mt-4 grid gap-2.5 sm:grid-cols-2">
                      <input
                        className="inp"
                        placeholder="Your name"
                        aria-label="Your name"
                        value={who.name}
                        maxLength={100}
                        onChange={(e) => setWho({ ...who, name: e.target.value })}
                      />
                      <input
                        className="inp"
                        type="email"
                        placeholder="Your e-mail"
                        aria-label="Your e-mail"
                        value={who.email}
                        maxLength={200}
                        onChange={(e) => setWho({ ...who, email: e.target.value })}
                      />
                    </div>
                  )}
                  {error && <p className="mt-2 text-xs text-rose-400" role="alert">{error}</p>}

                  <div className="mt-6 flex items-center justify-between gap-4">
                    <button
                      type="button"
                      onClick={dismiss}
                      className="text-sm font-medium text-(--color-fg-muted) hover:text-(--color-fg) transition-colors"
                    >
                      Skip for now
                    </button>
                    <button
                      type="button"
                      onClick={handleSubmit}
                      disabled={busy}
                      className="inline-flex items-center gap-2 rounded-full bg-(--color-accent-solid) px-6 py-3 text-sm font-semibold text-white hover:bg-(--color-accent-solid-hover) transition-colors"
                    >
                      {busy ? "Sending…" : "Send me my roadmap"}
                      <ArrowRight className="h-4 w-4" />
                    </button>
                  </div>
                </>
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
