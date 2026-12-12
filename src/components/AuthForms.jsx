import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowLeft, Check, Eye, EyeOff, KeyRound, Loader2, Mail, MailCheck, ShieldCheck } from "lucide-react";
import { auth, hasSession, PASSWORD_RULES, passwordOk } from "../lib/auth";
import { loginWithPassword, logout, verifyLoginOtp, verifySignup } from "../lib/account";

// Sign-in, sign-up and password reset on the Anobyt auth service. Exactly four ways in:
// email + password, email code (OTP), Google and GitHub. Every successful sign-in calls
// onSignedIn(user); the page decides where to go next.

const NEXT_KEY = "anobyt_auth_next";
/** Remembers where to return after the Google / GitHub round trip. */
export const rememberNext = (next) => {
  try {
    if (next) sessionStorage.setItem(NEXT_KEY, next);
    else sessionStorage.removeItem(NEXT_KEY);
  } catch {
    /* storage blocked: lands on the default page */
  }
};
export const takeNext = () => {
  try {
    const v = sessionStorage.getItem(NEXT_KEY);
    sessionStorage.removeItem(NEXT_KEY);
    return v;
  } catch {
    return null;
  }
};

const COPY = {
  email: ["Welcome back", "Sign in to your tests, interviews, scorecards and courses."],
  method: ["How do you want to sign in?", null],
  password: ["Enter your password", null],
  otp: ["Check your email", null],
  signup: ["Create your account", "Free to create. Your progress and results stay with your account."],
  "signup-otp": ["Verify your email", null],
  forgot: ["Reset your password", "We'll email you a 6-digit code to confirm it's you."],
  "forgot-otp": ["Enter the reset code", null],
  "forgot-new": ["Choose a new password", "You'll be signed out of every other device."],
  "forgot-done": ["Password changed", "Sign in with your new password."],
};

/** The whole sign-in / sign-up / reset flow. `initial`: "login" | "signup" | "forgot". */
export function AuthFlow({ initial = "login", next, onSignedIn }) {
  const [view, setView] = useState(initial === "signup" ? "signup" : initial === "forgot" ? "forgot" : "email");
  const [email, setEmail] = useState("");
  const [err, setErr] = useState("");
  const [fieldErrors, setFieldErrors] = useState({});
  const [busy, setBusy] = useState(false);
  const [resetToken, setResetToken] = useState("");

  const go = (v) => {
    setErr("");
    setFieldErrors({});
    setView(v);
  };

  /** Runs an API step with busy / error handling. Returns true on success. */
  async function run(fn) {
    setErr("");
    setFieldErrors({});
    setBusy(true);
    try {
      await fn();
      return true;
    } catch (e) {
      if (e.code === "VALIDATION_FAILED" && Object.keys(e.fieldErrors).length) setFieldErrors(e.fieldErrors);
      else setErr(e.message);
      return false;
    } finally {
      setBusy(false);
    }
  }

  const done = (user) => onSignedIn?.(user);
  const [title, lead] = COPY[view];
  const shared = { email, busy, err, run, go };

  return (
    <div className="au-flow" key={view}>
      {!["email", "signup", "forgot"].includes(view) && view !== "forgot-done" && (
        <button
          type="button"
          className="au-back"
          onClick={() => go(view.startsWith("signup") ? "signup" : view.startsWith("forgot") ? "forgot" : view === "method" ? "email" : "method")}
        >
          <ArrowLeft className="h-4 w-4" /> Back
        </button>
      )}
      <h1 className="au-title">{title}</h1>
      {lead && <p className="au-lead">{lead}</p>}
      {["method", "password", "otp", "signup-otp", "forgot-otp"].includes(view) && (
        <button type="button" className="au-chip" onClick={() => go(view.startsWith("signup") ? "signup" : view.startsWith("forgot") ? "forgot" : "email")} title="Use a different email">
          <Mail className="h-4 w-4" /> {email} <span>Change</span>
        </button>
      )}

      {view === "email" && (
        <EmailStep
          {...shared}
          onEmail={(e) => {
            setEmail(e);
            go("method");
          }}
          next={next}
          onSignup={() => go("signup")}
        />
      )}
      {view === "method" && (
        <MethodStep
          {...shared}
          onPassword={() => go("password")}
          onOtp={async () => (await run(() => auth.requestLoginOtp(email))) && go("otp")}
        />
      )}
      {view === "password" && (
        <PasswordStep {...shared} onSubmit={(p) => run(async () => done(await loginWithPassword(email, p)))} onForgot={() => go("forgot")} onOtp={() => go("method")} />
      )}
      {view === "otp" && (
        <OtpStep
          {...shared}
          text={<>If an account exists for this email, we sent a 6-digit code to it. It's valid for 10 minutes.</>}
          onVerify={(otp) => run(async () => done(await verifyLoginOtp(email, otp)))}
          onResend={() => run(() => auth.requestLoginOtp(email))}
          cta="Sign in"
        />
      )}

      {view === "signup" && (
        <SignupStep
          {...shared}
          fieldErrors={fieldErrors}
          next={next}
          onSubmit={(f) =>
            run(async () => {
              await auth.signup(f.name, f.email, f.password, f.confirm);
              setEmail(f.email);
            }).then((ok) => ok && go("signup-otp"))
          }
          onLogin={() => go("email")}
        />
      )}
      {view === "signup-otp" && (
        <OtpStep
          {...shared}
          text={<>We sent a 6-digit code to your email. Enter it to create your account. Check spam if it isn't in your inbox.</>}
          onVerify={(otp) => run(async () => done(await verifySignup(email, otp)))}
          onResend={() => run(() => auth.resendSignupOtp(email))}
          cta="Verify and create account"
        />
      )}

      {view === "forgot" && (
        <ForgotStep
          {...shared}
          initialEmail={email}
          onSubmit={(e) =>
            run(async () => {
              await auth.forgotPassword(e);
              setEmail(e);
            }).then((ok) => ok && go("forgot-otp"))
          }
          onLogin={() => go("email")}
        />
      )}
      {view === "forgot-otp" && (
        <OtpStep
          {...shared}
          text={<>If an account exists for this email, we sent a 6-digit reset code to it.</>}
          onVerify={(otp) =>
            run(async () => {
              const r = await auth.verifyResetOtp(email, otp);
              setResetToken(r.resetToken);
            }).then((ok) => ok && go("forgot-new"))
          }
          onResend={() => run(() => auth.forgotPassword(email))}
          cta="Continue"
        />
      )}
      {view === "forgot-new" && (
        <NewPasswordStep
          {...shared}
          fieldErrors={fieldErrors}
          onSubmit={(p, c) =>
            run(async () => {
              await auth.resetPassword(resetToken, p, c);
              // Every session was revoked, this one included: sign out here too.
              if (hasSession()) await logout();
            }).then((ok) => ok && go("forgot-done"))
          }
          onRestart={() => go("forgot")}
        />
      )}
      {view === "forgot-done" && (
        <div className="au-success">
          <span className="au-success-ic">
            <ShieldCheck className="h-6 w-6" />
          </span>
          <p>Your password was updated and every other session was signed out. We've emailed you a confirmation.</p>
          <button type="button" className="au-btn" onClick={() => go("password")}>
            Sign in now
          </button>
        </div>
      )}
    </div>
  );
}

// ---- Steps ----

function EmailStep({ email, busy, err, onEmail, onSignup, next }) {
  const [v, setV] = useState(email || "");
  return (
    <>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          onEmail(v.trim().toLowerCase());
        }}
      >
        <Field label="Email address" id="au-email">
          <input id="au-email" className="au-inp" type="email" value={v} onChange={(e) => setV(e.target.value)} required autoComplete="email" autoFocus placeholder="you@college.edu" />
        </Field>
        <ErrorNote err={err} />
        <button className="au-btn" disabled={busy}>
          Continue
        </button>
      </form>
      <Divider />
      <SocialButtons next={next} />
      <p className="au-foot">
        Don't have an account?{" "}
        <button type="button" className="au-link" onClick={onSignup}>
          Sign up
        </button>
      </p>
    </>
  );
}

function MethodStep({ busy, err, onPassword, onOtp }) {
  return (
    <div className="au-methods">
      <button type="button" className="au-method" onClick={onPassword} disabled={busy}>
        <span className="au-method-ic">
          <KeyRound className="h-5 w-5" />
        </span>
        <span>
          <b>Continue with password</b>
          <small>Use the password you set for Anobyt.</small>
        </span>
      </button>
      <button type="button" className="au-method" onClick={onOtp} disabled={busy}>
        <span className="au-method-ic">{busy ? <Loader2 className="h-5 w-5 au-spin" /> : <MailCheck className="h-5 w-5" />}</span>
        <span>
          <b>Login with email OTP</b>
          <small>We'll email you a 6-digit code. No password needed.</small>
        </span>
      </button>
      <ErrorNote err={err} />
    </div>
  );
}

function PasswordStep({ busy, err, onSubmit, onForgot, onOtp }) {
  const [p, setP] = useState("");
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        onSubmit(p);
      }}
    >
      <Field
        label="Password"
        id="au-pass"
        extra={
          <button type="button" className="au-link" onClick={onForgot}>
            Forgot password?
          </button>
        }
      >
        <PasswordInput id="au-pass" value={p} onChange={setP} autoComplete="current-password" autoFocus />
      </Field>
      <ErrorNote err={err} />
      {err && /incorrect email or password/i.test(err) && (
        <p className="au-hint">
          Signed up with Google or GitHub? You may not have a password yet.{" "}
          <button type="button" className="au-link" onClick={onOtp}>
            Use an email code
          </button>{" "}
          or{" "}
          <button type="button" className="au-link" onClick={onForgot}>
            set a password
          </button>
          .
        </p>
      )}
      <button className="au-btn" disabled={busy || !p}>
        {busy ? <Loader2 className="h-4 w-4 au-spin" /> : null} {busy ? "Signing in…" : "Sign in"}
      </button>
    </form>
  );
}

function OtpStep({ busy, err, text, onVerify, onResend, cta }) {
  const [otp, setOtp] = useState("");
  const [wait, setWait] = useCooldown(60);
  const [sent, setSent] = useState(false);
  const submitted = useRef("");

  const verify = (code) => {
    if (!OTP_RE.test(code) || busy || submitted.current === code) return;
    submitted.current = code;
    onVerify(code).then((ok) => {
      if (!ok) submitted.current = "";
    });
  };

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        submitted.current = "";
        verify(otp);
      }}
    >
      <p className="au-text">{text}</p>
      <OtpInput value={otp} onChange={setOtp} onComplete={verify} disabled={busy} />
      <ErrorNote err={err} />
      {sent && !err && <p className="au-ok">A new code is on its way. The previous one no longer works.</p>}
      <button className="au-btn" disabled={busy || !OTP_RE.test(otp)}>
        {busy ? <Loader2 className="h-4 w-4 au-spin" /> : null} {busy ? "Checking…" : cta}
      </button>
      <p className="au-foot">
        Didn't get it?{" "}
        <button
          type="button"
          className="au-link"
          disabled={wait > 0 || busy}
          onClick={async () => {
            setSent(false);
            const ok = await onResend();
            if (ok) {
              setOtp("");
              setSent(true);
              submitted.current = "";
            }
            setWait(60);
          }}
        >
          {wait > 0 ? `Resend code in ${wait}s` : "Resend code"}
        </button>
      </p>
    </form>
  );
}

function SignupStep({ busy, err, fieldErrors, onSubmit, onLogin, next }) {
  const [f, setF] = useState({ name: "", email: "", password: "", confirm: "" });
  const set = (k) => (v) => setF({ ...f, [k]: typeof v === "string" ? v : v.target.value });
  const ok = f.name.trim() && f.email && passwordOk(f.password) && f.password === f.confirm;
  return (
    <>
      <SocialButtons next={next} label="Sign up" />
      <Divider text="or sign up with email" />
      <form
        onSubmit={(e) => {
          e.preventDefault();
          onSubmit({ name: f.name.trim(), email: f.email.trim().toLowerCase(), password: f.password, confirm: f.confirm });
        }}
      >
        <Field label="Full name" id="au-name" error={fieldErrors.name}>
          <input id="au-name" className="au-inp" value={f.name} onChange={set("name")} required maxLength={100} autoComplete="name" autoFocus placeholder="Your name" />
        </Field>
        <Field label="Email address" id="au-semail" error={fieldErrors.email}>
          <input id="au-semail" className="au-inp" type="email" value={f.email} onChange={set("email")} required autoComplete="email" placeholder="you@college.edu" />
        </Field>
        <Field label="Password" id="au-spass" error={fieldErrors.password}>
          <PasswordInput id="au-spass" value={f.password} onChange={set("password")} autoComplete="new-password" />
        </Field>
        <Field label="Confirm password" id="au-sconf" error={fieldErrors.passwordConfirmed || fieldErrors.confirmPassword}>
          <PasswordInput id="au-sconf" value={f.confirm} onChange={set("confirm")} autoComplete="new-password" />
        </Field>
        <PasswordRules password={f.password} confirm={f.confirm} />
        <ErrorNote err={err} />
        <button className="au-btn" disabled={busy || !ok}>
          {busy ? <Loader2 className="h-4 w-4 au-spin" /> : null} {busy ? "Sending code…" : "Create account"}
        </button>
      </form>
      <p className="au-foot">
        Already have an account?{" "}
        <button type="button" className="au-link" onClick={onLogin}>
          Sign in
        </button>
      </p>
    </>
  );
}

function ForgotStep({ busy, err, initialEmail, onSubmit, onLogin }) {
  const [v, setV] = useState(initialEmail || "");
  return (
    <>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          onSubmit(v.trim().toLowerCase());
        }}
      >
        <Field label="Account email" id="au-femail">
          <input id="au-femail" className="au-inp" type="email" value={v} onChange={(e) => setV(e.target.value)} required autoComplete="email" autoFocus placeholder="you@college.edu" />
        </Field>
        <p className="au-hint">Signed up with Google or GitHub? Use this to add a password to your account.</p>
        <ErrorNote err={err} />
        <button className="au-btn" disabled={busy}>
          {busy ? <Loader2 className="h-4 w-4 au-spin" /> : null} {busy ? "Sending…" : "Send reset code"}
        </button>
      </form>
      <p className="au-foot">
        Remembered it?{" "}
        <button type="button" className="au-link" onClick={onLogin}>
          Back to sign in
        </button>
      </p>
    </>
  );
}

function NewPasswordStep({ busy, err, fieldErrors, onSubmit, onRestart }) {
  const [p, setP] = useState("");
  const [c, setC] = useState("");
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        onSubmit(p, c);
      }}
    >
      <Field label="New password" id="au-np" error={fieldErrors.newPassword}>
        <PasswordInput id="au-np" value={p} onChange={setP} autoComplete="new-password" autoFocus />
      </Field>
      <Field label="Confirm new password" id="au-nc" error={fieldErrors.passwordConfirmed || fieldErrors.confirmPassword}>
        <PasswordInput id="au-nc" value={c} onChange={setC} autoComplete="new-password" />
      </Field>
      <PasswordRules password={p} confirm={c} />
      <ErrorNote err={err} />
      {err && /expired/i.test(err) && (
        <p className="au-hint">
          <button type="button" className="au-link" onClick={onRestart}>
            Start again
          </button>
        </p>
      )}
      <button className="au-btn" disabled={busy || !passwordOk(p) || p !== c}>
        {busy ? <Loader2 className="h-4 w-4 au-spin" /> : null} {busy ? "Saving…" : "Save new password"}
      </button>
    </form>
  );
}

// ---- Pieces ----

function Field({ label, id, error, extra, children }) {
  return (
    <div className="au-field">
      <div className="au-label-row">
        <label htmlFor={id}>{label}</label>
        {extra}
      </div>
      {children}
      {error && <p className="au-field-err">{error}</p>}
    </div>
  );
}

function PasswordInput({ id, value, onChange, autoComplete, autoFocus }) {
  const [show, setShow] = useState(false);
  return (
    <div className="au-pass">
      <input
        id={id}
        className="au-inp"
        type={show ? "text" : "password"}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        required
        maxLength={128}
        autoComplete={autoComplete}
        autoFocus={autoFocus}
        placeholder="••••••••"
      />
      <button type="button" onClick={() => setShow(!show)} aria-label={show ? "Hide password" : "Show password"} title={show ? "Hide password" : "Show password"}>
        {show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
      </button>
    </div>
  );
}

function PasswordRules({ password, confirm }) {
  if (!password) return null;
  const rules = [...PASSWORD_RULES, ["Both passwords match", () => !!confirm && password === confirm]];
  return (
    <ul className="au-rules">
      {rules.map(([t, test]) => {
        const ok = test(password);
        return (
          <li key={t} className={ok ? "ok" : ""}>
            <Check className="h-3.5 w-3.5" /> {t}
          </li>
        );
      })}
    </ul>
  );
}

const OTP_RE = /^\d{6}$/;

/** Six single-digit boxes; pasting a full code fills all of them. */
export function OtpInput({ value, onChange, onComplete, disabled }) {
  const refs = useRef([]);
  // `value` keeps each box in its position: a blank box is a space ("12 4" = boxes 1, 2 and 4).
  const digits = Array.from({ length: 6 }, (_, i) => (value[i] && value[i] !== " " ? value[i] : ""));

  useEffect(() => {
    refs.current[0]?.focus();
  }, []);

  const setAt = (i, d) => {
    const arr = digits.slice();
    arr[i] = d;
    const v = arr.map((x) => x || " ").join("").trimEnd();
    onChange(v);
    if (OTP_RE.test(v)) onComplete?.(v);
  };

  return (
    <div className="au-otp" onPaste={(e) => {
      const t = e.clipboardData.getData("text").replace(/\D/g, "").slice(0, 6);
      if (!t) return;
      e.preventDefault();
      onChange(t);
      refs.current[Math.min(t.length, 5)]?.focus();
      if (t.length === 6) onComplete?.(t);
    }}>
      {digits.map((d, i) => (
        <input
          key={i}
          ref={(el) => (refs.current[i] = el)}
          value={d}
          inputMode="numeric"
          autoComplete={i === 0 ? "one-time-code" : "off"}
          maxLength={1}
          disabled={disabled}
          aria-label={`Digit ${i + 1}`}
          onChange={(e) => {
            const c = e.target.value.replace(/\D/g, "").slice(-1);
            if (!c) return;
            setAt(i, c);
            refs.current[i + 1]?.focus();
          }}
          onKeyDown={(e) => {
            if (e.key === "Backspace") {
              e.preventDefault();
              if (d) setAt(i, "");
              else if (i > 0) {
                setAt(i - 1, "");
                refs.current[i - 1]?.focus();
              }
            } else if (e.key === "ArrowLeft" && i > 0) refs.current[i - 1]?.focus();
            else if (e.key === "ArrowRight" && i < 5) refs.current[i + 1]?.focus();
          }}
          onFocus={(e) => e.target.select()}
        />
      ))}
    </div>
  );
}

function useCooldown(initial) {
  const [left, setLeft] = useState(initial);
  useEffect(() => {
    if (left <= 0) return;
    const t = setTimeout(() => setLeft((n) => n - 1), 1000);
    return () => clearTimeout(t);
  }, [left]);
  return [left, setLeft];
}

function Divider({ text = "or" }) {
  return (
    <div className="au-divider">
      <span>{text}</span>
    </div>
  );
}

function ErrorNote({ err }) {
  return err ? (
    <p className="au-err" role="alert">
      {err}
    </p>
  ) : null;
}

/** "Continue with Google / GitHub": full-page redirects to the auth service. */
export function SocialButtons({ next, label = "Continue" }) {
  const start = (provider) => {
    rememberNext(next);
    window.location.href = auth.oauthUrl(provider);
  };
  return (
    <div className="au-social">
      <button type="button" className="au-sbtn" onClick={() => start("google")}>
        <GoogleIcon /> {label} with Google
      </button>
      <button type="button" className="au-sbtn" onClick={() => start("github")}>
        <GitHubIcon /> {label} with GitHub
      </button>
    </div>
  );
}

const GoogleIcon = () => (
  <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true">
    <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z" />
    <path fill="#FF3D00" d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
    <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-7.9l-6.5 5C9.5 39.6 16.2 44 24 44z" />
    <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C36.9 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z" />
  </svg>
);

const GitHubIcon = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
    <path d="M12 .5C5.7.5.5 5.7.5 12c0 5.1 3.3 9.4 7.9 10.9.6.1.8-.3.8-.6v-2c-3.2.7-3.9-1.5-3.9-1.5-.5-1.3-1.3-1.7-1.3-1.7-1-.7.1-.7.1-.7 1.2.1 1.8 1.2 1.8 1.2 1 1.8 2.8 1.3 3.5 1 .1-.8.4-1.3.7-1.6-2.6-.3-5.3-1.3-5.3-5.7 0-1.3.5-2.3 1.2-3.1-.1-.3-.5-1.5.1-3.2 0 0 1-.3 3.3 1.2a11.5 11.5 0 0 1 6 0C17.3 4.7 18.3 5 18.3 5c.7 1.7.2 2.9.1 3.2.8.8 1.2 1.9 1.2 3.1 0 4.4-2.7 5.4-5.3 5.7.4.4.8 1.1.8 2.2v3.3c0 .3.2.7.8.6A11.5 11.5 0 0 0 23.5 12C23.5 5.7 18.3.5 12 .5z" />
  </svg>
);

/** Small "sign in to continue" card used inside pages. */
export function SignInPrompt({ next, text = "Sign in to continue." }) {
  return (
    <div className="empty">
      <b>{text}</b>
      <span>
        <Link className="btn" to={`/login${next ? `?next=${encodeURIComponent(next)}` : ""}`} style={{ marginTop: 10 }}>
          Sign in
        </Link>
      </span>
    </div>
  );
}
