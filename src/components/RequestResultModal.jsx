import { useEffect } from "react";
import { Link } from "react-router-dom";
import { CheckCircle2, Loader2, X, XCircle } from "lucide-react";
import { CONTACT_EMAIL } from "../lib/contact";

/**
 * What happened to a request someone just sent. `state`: null (closed), { status: "sending" },
 * { status: "sent" } or { status: "failed", message }. A sent request waits in the admin's Requests
 * list; when the super admin approves it, the sender gets an e-mail from the Anobyt team.
 */
export default function RequestResultModal({ state, onClose, what = "request" }) {
  const open = !!state;
  const busy = state?.status === "sending";
  useEffect(() => {
    if (!open || busy) return;
    const onKey = (e) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, busy, onClose]);
  if (!open) return null;
  const sent = state.status === "sent";
  return (
    <div className="modal-back" onMouseDown={(e) => !busy && e.target === e.currentTarget && onClose()}>
      <div className="modal panel req-modal" role="dialog" aria-modal="true" aria-labelledby="req-modal-title">
        {!busy && (
          <button type="button" className="btn ghost sm modal-x" onClick={onClose} aria-label="Close">
            <X className="h-4 w-4" />
          </button>
        )}
        <div className={`req-modal-icon ${busy ? "wait" : sent ? "ok" : "bad"}`} aria-hidden="true">
          {busy ? <Loader2 className="spin" /> : sent ? <CheckCircle2 /> : <XCircle />}
        </div>
        <h3 id="req-modal-title">{busy ? `Sending your ${what}…` : sent ? "Request sent" : "Request not sent"}</h3>
        <div role="status">
          {busy ? (
            <p>One moment.</p>
          ) : sent ? (
            <>
              <p>
                Your {what} is now <b className="req-badge pending">Pending</b>. The Anobyt team will review it.
              </p>
              <p>
                When it's approved, you'll get an e-mail from <b>{CONTACT_EMAIL}</b>. You can follow its status under <i>Your requests</i> in your account.
              </p>
            </>
          ) : (
            <>
              <p>{state.message || "Something went wrong."}</p>
              <p className="note">Your details are still in the form. Please try again in a moment.</p>
            </>
          )}
        </div>
        {!busy && (
          <div className="row" style={{ marginTop: 16, justifyContent: "flex-end" }}>
            {sent ? (
              <>
                <button type="button" className="btn ghost" onClick={onClose}>
                  Close
                </button>
                <Link className="btn" to="/account#requests" onClick={onClose}>
                  See my requests
                </Link>
              </>
            ) : (
              <button type="button" className="btn" onClick={onClose}>
                Try again
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
