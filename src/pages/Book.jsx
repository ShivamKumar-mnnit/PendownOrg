import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { Head, Page } from "../components/ui";
import Select from "../components/Select";
import { DOMAIN_LABELS } from "../lib/domains";
import { normalizePhone, sendRequest } from "../lib/contact";
import RequestResultModal from "../components/RequestResultModal";
import { useAccount } from "../lib/account";
import { usePageSEO } from "../lib/seo";
import { sendLead } from "../lib/contentApi";

const SESSION_TYPES = ["Mock Interview", "1:1 Mentorship", "Resume & Career Review"];
// Short ids for links such as /book?type=mentorship from the Mentorship page.
const TYPE_IDS = { mock: SESSION_TYPES[0], mentorship: SESSION_TYPES[1], review: SESSION_TYPES[2] };

const EMPTY_FORM = { name: "", email: "", phone: "", sessionType: SESSION_TYPES[0], domain: "", company: "", resume: "", website: "" };

const HIGHLIGHTS = ["Matched to a mentor in your domain", "Confirmed by e-mail or a call", "Resume reviewed ahead of your session"];

/** The booking as lines, saved as the request's description. */
const bookingLines = (f) =>
  [
    `Name: ${f.name.trim()}`,
    `E-mail: ${f.email.trim()}`,
    `Phone: ${f.phone.trim()}`,
    `Session type: ${f.sessionType}`,
    f.domain && `Domain: ${f.domain}`,
    f.company.trim() && `Target company: ${f.company.trim()}`,
    f.resume.trim() && `Resume: ${f.resume.trim()}`,
  ].filter(Boolean);

export default function Book() {
  usePageSEO({
    title: "Book a Mock Interview or Mentorship Session",
    description:
      "Register for a 1:1 mock interview or mentorship session. Tell us your domain and we'll match you with a mentor and confirm your slot by e-mail or a call.",
    path: "/book",
  });

  const [searchParams] = useSearchParams();
  const prefillCompany = searchParams.get("company") || "";
  const prefillDomain = DOMAIN_LABELS.includes(searchParams.get("domain")) ? searchParams.get("domain") : "";

  const prefillType = TYPE_IDS[searchParams.get("type")] || SESSION_TYPES[0];

  const { user, loaded } = useAccount();
  const [form, setForm] = useState(() => ({ ...EMPTY_FORM, sessionType: prefillType, company: prefillCompany, domain: prefillDomain }));
  const [errors, setErrors] = useState({});
  const [result, setResult] = useState(null); // null | { status: "sending" | "sent" | "failed", message }
  const [sent, setSent] = useState(false);
  const next = encodeURIComponent(`/book${window.location.search}`);
  // Signed in: the account's name and e-mail, unless already typed.
  useEffect(() => {
    if (user) setForm((f) => ({ ...f, name: f.name || user.name || "", email: f.email || user.email || "" }));
  }, [user]);

  function update(field, value) {
    setForm((f) => ({ ...f, [field]: value }));
  }

  function validate() {
    const next = {};
    if (!form.name.trim()) next.name = "Enter your full name.";
    const digits = normalizePhone(form.phone);
    if (digits.length !== 12) next.phone = "Enter a valid 10-digit phone number.";
    if (!/^\S+@\S+\.\S+$/.test(form.email.trim())) next.email = "Enter your e-mail so we can confirm your slot.";
    if (!form.domain) next.domain = "Select a domain.";
    return next;
  }

  function handleSubmit(e) {
    e.preventDefault();
    const next = validate();
    setErrors(next);
    if (Object.keys(next).length > 0 || result?.status === "sending" || form.website) return;

    // Also kept in the admin Inbox of the site.
    sendLead({
      kind: "booking",
      name: form.name.trim(),
      phone: form.phone.trim(),
      data: { sessionType: form.sessionType, domain: form.domain, company: form.company.trim(), resume: form.resume.trim() },
    });
    setResult({ status: "sending" });
    sendRequest(`${form.sessionType} booking${form.company.trim() ? ` (${form.company.trim()})` : ""}`, bookingLines(form))
      .then(() => setResult({ status: "sent" }))
      .catch((err) => setResult({ status: "failed", message: err?.message || "It couldn't be sent." }));
  }

  const modal = (
    <RequestResultModal
      state={result}
      what="booking"
      onClose={() => {
        if (result?.status === "sent") setSent(true);
        setResult(null);
      }}
    />
  );

  function startOver() {
    setForm({ ...EMPTY_FORM, name: user?.name || "", email: user?.email || "" });
    setErrors({});
    setSent(false);
  }

  if (sent) {
    return (
      <Page narrow={620}>
        <Head title="Booking sent">
          Your {form.sessionType} booking in {form.domain} is pending. We'll match you with a mentor.
        </Head>
        <div className="panel">
          <p style={{ margin: 0, color: "var(--color-fg-muted)" }}>
            When the Anobyt team approves it, you'll get an e-mail at <b style={{ color: "var(--color-fg)" }}>{user?.email || form.email.trim()}</b>.
            You can follow its status under Your requests in your account.
          </p>
          <div className="row" style={{ marginTop: 18 }}>
            <Link className="btn" to="/account#requests">
              See my requests
            </Link>
            <button type="button" className="btn ghost" onClick={startOver}>
              Register another session
            </button>
          </div>
        </div>
      </Page>
    );
  }

  return (
    <Page narrow={760}>
      {modal}
      <Head title={prefillCompany ? `Let's mock your ${prefillCompany} interview` : "Book a session"}>
        Tell us who you are and what you're prepping for. We'll match you with a mentor in your domain and confirm your slot
        by e-mail or a call.
      </Head>
      <div className="row" style={{ marginBottom: 24 }}>
        {HIGHLIGHTS.map((text) => (
          <span className="chip" key={text}>
            {text}
          </span>
        ))}
      </div>

      <form className="panel" onSubmit={handleSubmit} noValidate>
        <div className="two">
          <Field label="Full name" error={errors.name}>
            <input type="text" value={form.name} onChange={(e) => update("name", e.target.value)} className={inputClass(errors.name)} />
          </Field>
          <Field label="E-mail" error={errors.email} hint="We confirm your slot here.">
            <input type="email" value={form.email} onChange={(e) => update("email", e.target.value)} className={inputClass(errors.email)} />
          </Field>
        </div>

        <div className="two">
          <Field label="Phone number" error={errors.phone} hint="We may call you on this number.">
            <input type="tel" value={form.phone} onChange={(e) => update("phone", e.target.value)} className={inputClass(errors.phone)} />
          </Field>
          <div />
        </div>

        <div className="two">
          <Field label="Session type">
            <Select value={form.sessionType} onChange={(v) => update("sessionType", v)} options={SESSION_TYPES} />
          </Field>
          <Field label="Domain" error={errors.domain}>
            <Select
              value={form.domain}
              onChange={(v) => update("domain", v)}
              options={DOMAIN_LABELS}
              placeholder="Select a domain"
              error={errors.domain}
            />
          </Field>
        </div>

        <div className="two">
          <Field label="Target company" hint="Optional. We'll tailor the mock interview to their process.">
            <input
              type="text"
              value={form.company}
              onChange={(e) => update("company", e.target.value)}
              placeholder="e.g. Google, TCS, Deloitte..."
              className={inputClass()}
            />
          </Field>
          <Field label="Resume link" hint="Optional. Google Drive, LinkedIn, etc.">
            <input
              type="text"
              value={form.resume}
              onChange={(e) => update("resume", e.target.value)}
              placeholder="https://drive.google.com/..."
              className={inputClass()}
            />
          </Field>
        </div>

        <input className="hp" tabIndex={-1} autoComplete="off" aria-hidden="true" value={form.website} onChange={(e) => update("website", e.target.value)} />
        <div className="row" style={{ marginTop: 22 }}>
          {!loaded || user ? (
            <button type="submit" className="btn" disabled={!loaded || result?.status === "sending"}>
              {result?.status === "sending" ? "Sending…" : "Confirm and register"}
            </button>
          ) : (
            <>
              <Link className="btn" to={`/login?next=${next}`}>
                Sign in to register
              </Link>
              <Link className="btn ghost" to={`/signup?next=${next}`}>
                Create a free account
              </Link>
            </>
          )}
        </div>
        <div className="note">
          {loaded && !user
            ? "Booking needs an Anobyt account, so you can follow its status. It takes a minute."
            : "Your booking goes to the Anobyt team. You'll get an e-mail when it's approved."}
        </div>
      </form>

      <div className="note" style={{ marginTop: 20 }}>
        Onboarding students in bulk instead?{" "}
        <Link to="/colleges" style={{ color: "var(--color-accent)" }}>
          Go to the colleges page
        </Link>
      </div>
    </Page>
  );
}

function Field({ label, error, hint, children }) {
  return (
    <div>
      <label className="l">{label}</label>
      {children}
      {error ? (
        <div className="note">
          <span className="bad">{error}</span>
        </div>
      ) : hint ? (
        <div className="note" style={{ marginTop: 6 }}>
          {hint}
        </div>
      ) : null}
    </div>
  );
}

function inputClass(error) {
  return `inp${error ? " err" : ""}`;
}
