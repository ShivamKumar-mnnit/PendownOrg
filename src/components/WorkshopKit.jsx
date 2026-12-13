import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Check } from "lucide-react";
import WhatsAppIcon from "./WhatsAppIcon";
import { CONTACT_EMAIL, buildAdminWaLink, buildMailLink, openWhatsApp } from "../lib/whatsapp";
import { useAccount } from "../lib/account";
import { addRequest, getProfile, saveProfile } from "../lib/profile";
import { post } from "../lib/data";
import { usePageSEO } from "../lib/seo";
import { C, HUES, scrollToForm, tint, useKitFont } from "../lib/workshopKit";

// The workshop pages (/junior, /colleges, /government-exams) share one layout and one
// booking form; each page passes its own words, catalogue and interactive pieces.

export function Stars({ n, of = 3 }) {
  return (
    <span className="jr-stars" aria-label={`${n} of ${of} stars`}>
      {Array.from({ length: of }, (_, i) => (
        <span key={i} className={i < n ? "on" : ""}>
          ★
        </span>
      ))}
    </span>
  );
}

export function SecHead({ sticker, color, eyebrow, title, children }) {
  return (
    <div className="jr-head">
      <span className="jr-sticker-badge" style={tint(color)}>
        {sticker} {eyebrow}
      </span>
      <h2>{title}</h2>
      {children && <p>{children}</p>}
    </div>
  );
}

function Field({ id, label, error, children }) {
  return (
    <div>
      <label className="l" htmlFor={id}>
        {label}
      </label>
      {children}
      {error && (
        <div className="note">
          <span className="bad">{error}</span>
        </div>
      )}
    </div>
  );
}

// ---------------------------------------------------------------- booking

const MODES = ["On campus", "Online", "Not sure yet"];
const EMPTY = { org: "", city: "", name: "", role: "", phone: "", email: "", groups: [], students: "", topic: "", mode: MODES[0], when: "", message: "", website: "" };

/** Starting values: account name + email, then the details saved from the last booking on this device. */
function prefill(user) {
  const p = getProfile(user);
  return { ...EMPTY, name: user.name || "", email: user.email || "", phone: p.phone || "", org: p.organization || "", city: p.city || "", role: p.designation || "" };
}

/** The request as plain lines, used for WhatsApp and for the saved request. */
function detailLines(b, f) {
  return [
    `${b.orgWord}: ${f.org}${f.city ? `, ${f.city}` : ""}`,
    `Contact: ${f.name}${f.role ? ` (${f.role})` : ""}`,
    f.phone && `Phone: ${f.phone}`,
    f.email && `Email: ${f.email}`,
    `${b.groups.label}: ${f.groups.length ? f.groups.join(", ") : "Not specified"}`,
    `Topic: ${f.topic || "Not sure yet"}`,
    f.students && `${b.countWord}: about ${f.students}`,
    `Where: ${f.mode}`,
    f.when && `When: ${f.when}`,
    f.message && `Note: ${f.message}`,
  ].filter(Boolean);
}

/** Class names: the playful workshop look, or the plain site look (b.plain). */
const look = (plain) =>
  plain
    ? { box: "panel wk-plain", btn: "btn", ghost: "btn ghost", green: {}, orange: {}, fun: false, groups: "pick", group: (on) => `chip${on ? " on" : ""}` }
    : { box: "jr-form", btn: "jr-btn", ghost: "jr-btn ghost", green: tint(C.green), orange: tint(C.orange), fun: true, groups: "jr-classes", group: (on) => (on ? "on" : "") };

/**
 * Booking form. Sending needs an Anobyt account: it opens WhatsApp to the Anobyt team with
 * every detail, and saves the same details as a request on the data service, so it shows
 * on the sender's account page and in the admin's requests.
 */
export function WorkshopBooking({ b }) {
  const { user, loaded } = useAccount();
  // Back from sign-in at <page>#book-workshop: the page loads lazily, so scroll once the form is here.
  useEffect(() => {
    if (loaded && window.location.hash === "#book-workshop") document.getElementById("book-workshop")?.scrollIntoView({ block: "start" });
  }, [loaded]);
  if (!loaded)
    return (
      <div className={`${look(b.plain).box} jr-done`}>
        <p className="note">Loading…</p>
      </div>
    );
  if (!user) return <BookingSignIn path={b.path} plain={b.plain} />;
  return <BookingFormFor b={b} user={user} />;
}

function BookingSignIn({ path, plain }) {
  const next = encodeURIComponent(`${path}#book-workshop`);
  const k = look(plain);
  return (
    <div className={`${k.box} jr-done`}>
      {k.fun && <div className="jr-ticket">🎟️</div>}
      {k.fun && (
        <div className="jr-confetti" aria-hidden="true">
          🔐
        </div>
      )}
      <h3>Sign in to book a workshop</h3>
      <p>It takes a minute. We'll fill in your details for you, and you can follow every request from your account.</p>
      <div className="row" style={{ justifyContent: "center" }}>
        <Link className={k.btn} style={k.orange} to={`/login?next=${next}`}>
          Sign in
        </Link>
        <Link className={k.ghost} to={`/signup?next=${next}`}>
          Create a free account
        </Link>
      </div>
    </div>
  );
}

function BookingFormFor({ b, user }) {
  const [form, setForm] = useState(() => prefill(user));
  const [prefilled] = useState(() => !!(form.org || form.phone));
  const [errors, setErrors] = useState({});
  const [done, setDone] = useState(null); // null | { saved: "saving" | "yes" | error message }
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });
  const order = (x) => b.groups.items.indexOf(x);
  const toggle = (g) => setForm((f) => ({ ...f, groups: f.groups.includes(g) ? f.groups.filter((x) => x !== g) : [...f.groups, g].sort((x, y) => order(x) - order(y)) }));
  const clean = (f) => Object.fromEntries(Object.entries(f).map(([k, v]) => [k, typeof v === "string" ? v.trim() : v]));
  const waText = (f) => [b.waIntro, "", ...detailLines(b, f)].join("\n");
  const k = look(b.plain);

  function send(e) {
    e.preventDefault();
    const next = {};
    if (!form.org.trim()) next.org = b.org.error;
    if (!form.name.trim()) next.name = "Enter a contact person.";
    if (!form.phone.trim() && !form.email.trim()) next.phone = "Add a phone number or an email.";
    if (form.email && !/^\S+@\S+\.\S+$/.test(form.email.trim())) next.email = "Enter a valid email or leave it empty.";
    setErrors(next);
    if (Object.keys(next).length) return;
    if (form.website) return; // honeypot: bots fill the hidden field

    const f = clean(form);
    // Opened straight from the submit click, so browsers don't block it as a pop-up.
    openWhatsApp(buildAdminWaLink(waText(f)));
    saveProfile(user, { phone: f.phone, organization: f.org, city: f.city, designation: f.role });
    // Shown under "Your requests" on the account page (this device).
    addRequest(user, b.kind, `${b.requestTitle}: ${f.org}`, Object.fromEntries(detailLines(b, f).map((l) => [l.slice(0, l.indexOf(":")), l.slice(l.indexOf(":") + 2)])));
    setDone({ saved: "saving" });
    post("/requests", { type: "OTHER", title: `${b.requestTitle}: ${f.org}`.slice(0, 200), description: detailLines(b, f).join("\n") })
      .then(() => setDone({ saved: "yes" }))
      .catch((err) => setDone({ saved: err?.message || "It couldn't be saved." }));
  }

  if (done) {
    const f = clean(form);
    return (
      <div className={`${k.box} jr-done`}>
        {k.fun && (
          <div className="jr-confetti" aria-hidden="true">
            🎉
          </div>
        )}
        <h3>Almost done: press Send in WhatsApp</h3>
        <p>
          Thanks, {f.name.split(" ")[0]}. WhatsApp opened with your request for {f.org}. Press <b>Send</b> there and we'll call you within a day.
        </p>
        <p className="note" role="status">
          {done.saved === "saving"
            ? "Saving a copy to your account…"
            : done.saved === "yes"
              ? "A copy is saved in your account."
              : `We couldn't save a copy to your account (${done.saved}). Your WhatsApp message is all we need.`}
        </p>
        <div className="row" style={{ justifyContent: "center" }}>
          <a className={k.btn} style={k.green} href={buildAdminWaLink(waText(f))} target="_blank" rel="noopener noreferrer">
            <WhatsAppIcon className="h-4 w-4" /> Open WhatsApp again
          </a>
          {done.saved === "yes" && (
            <Link className={k.ghost} to="/account">
              See it in my account
            </Link>
          )}
        </div>
        <button
          type="button"
          className="linkish"
          style={{ marginTop: 18 }}
          onClick={() => {
            setForm(prefill(user));
            setDone(null);
          }}
        >
          Send another request
        </button>
      </div>
    );
  }

  const id = (k) => `wk-${k}`;
  return (
    <form className={k.box} onSubmit={send} noValidate>
      {k.fun && <div className="jr-ticket">🎟️</div>}
      <h3>{b.formTitle}</h3>
      <p className="note" style={{ marginTop: 0 }}>
        {prefilled ? "We've filled in your details from last time. Check them and pick the workshop." : "Takes a minute. No payment needed to enquire."}
      </p>
      <div className="two">
        <Field id={id("org")} label={b.org.label} error={errors.org}>
          <input id={id("org")} className={`inp${errors.org ? " err" : ""}`} value={form.org} onChange={set("org")} maxLength={200} placeholder={b.org.placeholder} />
        </Field>
        <Field id={id("city")} label="City">
          <input id={id("city")} className="inp" value={form.city} onChange={set("city")} maxLength={100} placeholder="e.g. Prayagraj" />
        </Field>
      </div>
      <div className="two">
        <Field id={id("name")} label="Your name" error={errors.name}>
          <input id={id("name")} className={`inp${errors.name ? " err" : ""}`} value={form.name} onChange={set("name")} maxLength={120} autoComplete="name" />
        </Field>
        <Field id={id("role")} label="Your role">
          <input id={id("role")} className="inp" value={form.role} onChange={set("role")} maxLength={100} placeholder={b.rolePlaceholder} />
        </Field>
      </div>
      <div className="two">
        <Field id={id("phone")} label="Phone" error={errors.phone}>
          <input id={id("phone")} className={`inp${errors.phone ? " err" : ""}`} type="tel" value={form.phone} onChange={set("phone")} maxLength={20} autoComplete="tel" placeholder="70xxxxxxxx" />
        </Field>
        <Field id={id("email")} label="Email" error={errors.email}>
          <input id={id("email")} className={`inp${errors.email ? " err" : ""}`} type="email" value={form.email} onChange={set("email")} maxLength={200} autoComplete="email" placeholder="Optional" />
        </Field>
      </div>

      <span className="l">{b.groups.label}</span>
      <div className={k.groups} role="group" aria-label={b.groups.label}>
        {b.groups.items.map((g, i) => (
          <button key={g} type="button" aria-pressed={form.groups.includes(g)} className={k.group(form.groups.includes(g))} style={k.fun ? tint(HUES[i % HUES.length]) : undefined} onClick={() => toggle(g)}>
            {form.groups.includes(g) && <Check className="h-3.5 w-3.5" />} {b.groups.prefix}
            {g}
          </button>
        ))}
      </div>

      <div className="two">
        <Field id={id("topic")} label="Workshop topic">
          <select id={id("topic")} className="inp" value={form.topic} onChange={set("topic")}>
            <option value="">Not sure yet, suggest one</option>
            {b.topics.map(([key, e, , title]) => (
              <option key={key} value={title}>
                {e} {title}
              </option>
            ))}
          </select>
        </Field>
        <Field id={id("students")} label={b.countLabel}>
          <input id={id("students")} className="inp" type="number" min="1" max="10000" value={form.students} onChange={set("students")} placeholder="e.g. 120" />
        </Field>
      </div>
      <div className="two">
        <Field id={id("mode")} label="Where">
          <select id={id("mode")} className="inp" value={form.mode} onChange={set("mode")}>
            {MODES.map((m) => (
              <option key={m}>{m}</option>
            ))}
          </select>
        </Field>
        <Field id={id("when")} label="Preferred month or dates">
          <input id={id("when")} className="inp" value={form.when} onChange={set("when")} maxLength={100} placeholder={b.whenPlaceholder} />
        </Field>
      </div>
      <Field id={id("msg")} label="Anything else?">
        <textarea id={id("msg")} className="inp" rows={3} value={form.message} onChange={set("message")} maxLength={1000} placeholder={b.messagePlaceholder} />
      </Field>
      <input className="hp" tabIndex={-1} autoComplete="off" aria-hidden="true" value={form.website} onChange={set("website")} />
      <button className={k.fun ? "jr-btn jr-wide" : "btn wk-send"} style={{ marginTop: 18, ...k.orange }}>
        <WhatsAppIcon className="h-4 w-4" /> Send request on WhatsApp{k.fun ? " 🚀" : ""}
      </button>
    </form>
  );
}

// ---------------------------------------------------------------- page

/**
 * A whole workshop page. `p` holds the words and catalogue; `picker` (hero card) and `game`
 * (the playable section) are the page's own interactive pieces.
 */
export function WorkshopPage({ p, picker, game }) {
  usePageSEO(p.seo);
  useKitFont();
  const wa = buildAdminWaLink(p.waHello);

  return (
    <div className="jr">
      <section className="jr-hero">
        <div className="jr-stickers" aria-hidden="true">
          {p.stickers.map(([e, top, left], i) => (
            <span key={i} style={{ top, left, animationDelay: `${i * 0.6}s` }}>
              {e}
            </span>
          ))}
        </div>
        <div className="wrap jr-hero-grid">
          <div>
            <span className="jr-sticker-badge rise" style={tint(C.orange)}>
              {p.hero.badge}
            </span>
            <h1 className="rise">{p.hero.title}</h1>
            <p className="lead rise" style={{ animationDelay: ".12s" }}>
              {p.hero.lead}
            </p>
            <div className="row rise" style={{ animationDelay: ".24s" }}>
              <button type="button" className="jr-btn" style={tint(C.orange)} onClick={scrollToForm}>
                Book a workshop 🎟️
              </button>
              <a className="jr-btn ghost" href={wa} target="_blank" rel="noopener noreferrer">
                <WhatsAppIcon className="h-4 w-4" /> Talk to us on WhatsApp
              </a>
            </div>
            <div className="jr-chips rise" style={{ animationDelay: ".36s" }}>
              {p.hero.chips.map(([t, c]) => (
                <span key={t} style={tint(c)}>
                  {t}
                </span>
              ))}
            </div>
          </div>
          {picker}
        </div>
        <div className="jr-strip" aria-hidden="true">
          <div>
            {p.strip.concat(p.strip).map((t, i) => (
              <span key={i} style={tint(HUES[i % HUES.length])}>
                {t}
              </span>
            ))}
          </div>
        </div>
      </section>

      <section className="jr-sec">
        <div className="wrap">
          <div className="jr-split-head">
            <SecHead sticker="🧪" color={C.pink} eyebrow="Workshops" title={p.workshops.title}>
              {p.workshops.text}
            </SecHead>
            <button type="button" className="jr-btn ghost" onClick={scrollToForm}>
              Request a topic
            </button>
          </div>
          <div className="jr-grid">
            {p.workshops.items.map(([key, e, c, title, pill, text]) => (
              <div key={key} className="jr-card" style={tint(c)}>
                <span className="e">{e}</span>
                <span className="pill">{pill}</span>
                <h3>{title}</h3>
                <p>{text}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="jr-sec jr-sec-play">
        <div className="wrap">{game}</div>
      </section>

      <section className="jr-sec">
        <div className="wrap">
          <SecHead sticker="🗺️" color={C.blue} eyebrow="Formats" title={p.formats.title}>
            {p.formats.text}
          </SecHead>
          <div className="jr-formats">
            {p.formats.items.map(([e, title, time, text, lvl, c]) => (
              <div key={title} className={`jr-format${lvl === 2 ? " best" : ""}`} style={tint(c)}>
                {lvl === 2 && <span className="jr-ribbon">⭐ Most popular</span>}
                <div className="jr-format-top">
                  <span className="e">{e}</span>
                  <span className="lvl">
                    Level {lvl} <Stars n={lvl} />
                  </span>
                </div>
                <h3>{title}</h3>
                <b>{time}</b>
                <p>{text}</p>
              </div>
            ))}
          </div>
          <div className="jr-chips" style={{ marginTop: 22 }}>
            {p.formats.chips.map(([t, c]) => (
              <span key={t} style={tint(c)}>
                {t}
              </span>
            ))}
          </div>
        </div>
      </section>

      <section className="jr-sec jr-sec-tint">
        <div className="wrap jr-why">
          <div>
            <SecHead sticker="🎒" color={C.yellow} eyebrow={p.why.eyebrow} title={p.why.title}>
              {p.why.text}
            </SecHead>
            <ul className="jr-ticks">
              {p.why.ticks.map((t) => (
                <li key={t}>✅ {t}</li>
              ))}
            </ul>
          </div>
          <div className="jr-gets">
            {p.why.gets.map(([e, title, text, c], i) => (
              <div key={title} className="jr-get" style={{ ...tint(c), "--r": `${i % 2 ? 1.2 : -1.2}deg` }}>
                <span className="e">{e}</span>
                <h3>{title}</h3>
                <p>{text}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="jr-sec">
        <div className="wrap">
          <SecHead sticker="🧭" color={C.teal} eyebrow="How it works" title={p.steps.title} />
          <ol className="jr-map">
            {p.steps.items.map(([e, t, x], i) => (
              <li key={t} style={tint(HUES[(i * 2 + 1) % HUES.length])}>
                <span className="e">{e}</span>
                <small>Step {i + 1}</small>
                <h3>{t}</h3>
                <p>{x}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section className="jr-sec jr-sec-tint" id="book-workshop">
        <div className="wrap jr-book">
          <div>
            <SecHead sticker="🎟️" color={C.orange} eyebrow="Book a workshop" title={p.book.title}>
              Share a few details and we'll call you within a day with a plan and a quote.
            </SecHead>
            <div className="jr-ways">
              <a className="jr-way" style={tint(C.green)} href={wa} target="_blank" rel="noopener noreferrer">
                <span className="e">💬</span>
                <span>
                  <b>Chat on WhatsApp</b>
                  <small>The fastest way to reach us</small>
                </span>
              </a>
              <a className="jr-way" style={tint(C.blue)} href={buildMailLink(p.mailSubject)}>
                <span className="e">✉️</span>
                <span>
                  <b>Email us</b>
                  <small>{CONTACT_EMAIL}</small>
                </span>
              </a>
              <div className="jr-tip">💡 {p.book.tip}</div>
            </div>
          </div>
          <WorkshopBooking b={p.booking} />
        </div>
      </section>

      <section className="jr-sec">
        <div className="wrap">
          <SecHead sticker="❓" color={C.purple} eyebrow="FAQ" title={p.faq.title} />
          <div className="jr-faq">
            {p.faq.items.map(([q, a]) => (
              <details key={q}>
                <summary>{q}</summary>
                <p>{a}</p>
              </details>
            ))}
          </div>
        </div>
      </section>

      <section className="jr-sec" style={{ paddingTop: 0 }}>
        <div className="wrap">
          <div className="jr-cta">
            <div className="jr-cta-stickers" aria-hidden="true">
              {p.cta.stickers.map((s) => (
                <span key={s}>{s}</span>
              ))}
            </div>
            <h2>{p.cta.title}</h2>
            <p>{p.cta.text}</p>
            <div className="row" style={{ justifyContent: "center" }}>
              <button type="button" className="jr-btn light" onClick={scrollToForm}>
                Book a workshop 🎟️
              </button>
              <Link className="jr-btn outline-light" to="/about#contact">
                Contact us
              </Link>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
