// Runs after `vite build`. The site is a single-page React app, so without this every URL served
// the same empty <div id="root"> with canonical = the home page: Google saw every page as a copy
// of the home page, and AI crawlers (which don't run JavaScript) saw nothing at all.
//
// For every public page this writes dist/<path>.html with its own title, description,
// canonical URL, Open Graph tags, structured data (JSON-LD) and the page's real text inside
// #root. React replaces that text with the app as soon as it loads (createRoot().render), so
// visitors see the same site as before. It also writes sitemap.xml, robots.txt, llms.txt,
// llms-full.txt and app.html (the shell for every other route).

import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { COMPANIES, COMPANY_DISCLAIMER } from "../src/lib/companyPrep.js";
import { DEFAULT_COURSES, DEFAULT_FAQS } from "../src/lib/content/defaults.js";
import { GOVT_EXAMS, GOVT_FAQ } from "../src/lib/govExams.js";

const SITE = "https://anobyt.in";
const NAME = "Anobyt";
const ALT_NAMES = ["AnoByt", "Ano Byt", "Anobyt.in", "anobyt.in"];
const EMAILS = ["contact@anobyt.in", "anobyt@anobyt.in"];
const PHONE = "+91-70605-80713";
const DIST = join(dirname(fileURLToPath(import.meta.url)), "..", "dist");
const TODAY = new Date().toISOString().slice(0, 10);
const UPDATED = new Date().toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric", timeZone: "Asia/Kolkata" });

// ---------------------------------------------------------------- helpers

const esc = (s) => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const p = (t) => `<p>${esc(t)}</p>`;
const ul = (items) => `<ul>${items.map((i) => `<li>${i}</li>`).join("")}</ul>`;
const a = (href, text) => `<a href="${esc(href)}">${esc(text)}</a>`;
/** The page's address: anobyt.in + path, or its own `url` (the government exam page is on gov.anobyt.in). */
const pageUrl = (pg) => pg.url || `${SITE}${pg.path}`;
const clip = (s, n = 158) => {
  const t = String(s || "").replace(/\s+/g, " ").trim();
  return t.length <= n ? t : `${t.slice(0, n - 1).replace(/\s+\S*$/, "")}…`;
};

/** Live content from the site's own API at build time, falling back to the defaults in the repo. */
async function live(col, fallback) {
  try {
    const ctl = AbortSignal.timeout(8000);
    const r = await fetch(`${SITE}/api/content/${col}`, { signal: ctl });
    if (!r.ok) throw new Error(String(r.status));
    const d = await r.json();
    const items = (d.items || []).filter((x) => x.published !== false);
    return items.length ? items : fallback;
  } catch (e) {
    console.warn(`prerender: using built-in ${col} (${e.message})`);
    return fallback;
  }
}

// ---------------------------------------------------------------- structured data

const ORG = {
  "@type": ["Organization", "EducationalOrganization"],
  "@id": `${SITE}/#organization`,
  name: NAME,
  alternateName: ALT_NAMES,
  url: `${SITE}/`,
  logo: { "@type": "ImageObject", url: `${SITE}/anobyt-icon.svg` },
  image: `${SITE}/og-image.png`,
  description:
    "Anobyt helps college students get placement-ready with 1:1 mock interviews, mentorship from working professionals, coding problems, an online compiler, tests and company-wise hiring guides. Colleges can onboard whole batches.",
  email: EMAILS[0],
  telephone: PHONE,
  areaServed: { "@type": "Country", name: "India" },
  contactPoint: EMAILS.map((email) => ({ "@type": "ContactPoint", contactType: "customer support", email, telephone: PHONE, areaServed: "IN", availableLanguage: ["English", "Hindi"] })),
  knowsAbout: ["Mock interviews", "Campus placements", "Data structures and algorithms", "Coding interview preparation", "Mentorship", "Resume review"],
};
const WEBSITE = { "@type": "WebSite", "@id": `${SITE}/#website`, url: `${SITE}/`, name: NAME, alternateName: ALT_NAMES, publisher: { "@id": `${SITE}/#organization` }, inLanguage: "en-IN" };

const crumbs = (trail) => ({
  "@type": "BreadcrumbList",
  itemListElement: [["Home", "/"], ...trail].map(([name, path], i) => ({ "@type": "ListItem", position: i + 1, name, item: `${SITE}${path}` })),
});
const faqLd = (faqs) => ({
  "@type": "FAQPage",
  mainEntity: faqs.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })),
});

// ---------------------------------------------------------------- pages

const NAV = [
  ["/", "Home"],
  ["/book", "Book a mock interview"],
  ["/mentors", "Mentorship"],
  ["/prepare", "Prepare: school, college or government exams"],
  ["/problems", "Coding problems"],
  ["/compiler", "Online compiler"],
  ["/tests", "Tests"],
  ["/courses/tcs-codevita", "TCS CodeVita Crash Course"],
  ["/companies", "Company hiring guides"],
  ["/courses", "Courses"],
  ["/placement", "Placement guide"],
  ["/colleges", "For colleges"],
  ["/talks", "Tech talks"],
  ["/pricing", "Plans and pricing"],
  ["/junior", "Anobyt Junior (schools)"],
  ["/government-exams", "Government exam preparation"],
  ["/about", "About and contact"],
  ["/faq", "FAQ"],
];

function pages({ faqs, courses, events }) {
  const list = [];
  const add = (pg) => list.push(pg);

  add({
    path: "/",
    title: "Anobyt | Mock Interviews & Mentorship for College Students",
    description:
      "Anobyt helps college students crack placements: 1:1 mock interviews with industry mentors, coding practice, an online compiler, tests and hiring guides.",
    h1: "Anobyt: mock interviews and mentorship for college students",
    priority: "1.0",
    body: [
      p("Anobyt (anobyt.in) helps college students in India get ready for campus placements and internships. Practise with 1:1 mock interviews, learn from working professionals, and build your coding skills with coding problems, tests and an online compiler."),
      "<h2>What you can do on Anobyt</h2>",
      ul([
        `${a("/book", "Book a 1:1 mock interview or mentorship session")} matched to your domain: SDE, Data / AI, Product, Consulting and more.`,
        `${a("/problems", "Solve coding problems")} in the browser, with submissions checked against test cases.`,
        `${a("/compiler", "Run code online")} in Python, JavaScript, Java, C and C++, with no sign-up.`,
        `${a("/tests", "Take timed tests")} and see your score, solutions and progress by topic.`,
        `${a("/companies", "Read company-wise hiring guides")}: rounds, topics to prepare and tips for ${COMPANIES.length}+ recruiters.`,
        `${a("/courses", "Follow learning tracks")} for every year of college, and the ${a("/placement", "placement guide")}.`,
        `${a("/colleges", "Colleges and placement cells")} can onboard a whole batch for tests, mock interviews and score cards.`,
      ]),
      "<h2>Frequently asked questions</h2>",
      ...faqs.slice(0, 6).map((f) => `<h3>${esc(f.q)}</h3>${p(f.a)}`),
      `<h2>Contact Anobyt</h2>${p(`Email ${EMAILS.join(" or ")}.`)}`,
    ],
    ld: [faqLd(faqs.slice(0, 6))],
  });

  add({
    path: "/book",
    title: "Book a Mock Interview or Mentorship Session",
    description: "Register for a 1:1 mock interview or mentorship session on Anobyt. Tell us your domain and we'll match you with a mentor and confirm your slot.",
    h1: "Book a 1:1 mock interview or mentorship session",
    body: [
      p("Choose a mock interview, mentorship or resume review, pick your domain (SDE, Data / AI, Product, Consulting, Cybersecurity and more), and we'll match you with a working professional and confirm your slot."),
      ul(["Real interview format with a professional from your domain", "Clear feedback on what to improve", "First-timers welcome: sessions start from where you are"]),
    ],
  });

  add({
    path: "/mentors",
    title: "Mentorship and Sessions",
    description: "1:1 mock interviews, mentorship and resume reviews with working professionals on Anobyt, matched to your domain: SDE, Data / AI, Product, Consulting and more.",
    h1: "Mentorship and mock interview sessions",
    body: [p("Anobyt sessions pair you with working professionals for mock interviews, career mentorship and resume reviews, matched to the domain you want to work in."), p(`${a("/book", "Book a session")} to get started.`)],
  });

  add({
    path: "/colleges",
    title: "Placement Preparation & Workshops for Colleges",
    description: "Placement preparation for college students and workshops for colleges: coding problems, mock tests, DSA bootcamps, aptitude, mock interview drives and resume clinics.",
    h1: "Get your campus placement ready",
    body: [
      p("Anobyt runs hands-on workshops for every year of college, planned around your placement calendar: a single session, a placement bootcamp or a semester programme, on campus or online."),
      ul(["DSA bootcamp", "Placement aptitude", "Mock interview drive", "Resume and LinkedIn clinic", "Full-stack web in a day", "AI and ML hands-on", "Git, GitHub and open source", "Coding contests and CodeVita prep"].map(esc)),
      p(`To book a workshop, send a request from this page or email ${EMAILS.join(" or ")}.`),
    ],
  });

  add({
    path: "/compiler",
    title: "Online Code Compiler: Python, JavaScript, Java, C, C++",
    description: "Free online compiler and code editor from Anobyt. Write and run Python, JavaScript, Java, C and C++ in your browser, with custom input and no sign-up.",
    h1: "Free online compiler",
    body: [p("Write and run Python, JavaScript, Java, C and C++ code in your browser. Add your own input, see the output and errors explained in plain language. No sign-up needed.")],
  });

  add({
    path: "/problems",
    title: "Coding problems: practise and submit",
    description: "Solve coding problems in C, C++, Java, Python and JavaScript. Run your code, submit against hidden tests and track what you solved.",
    h1: "Coding problems",
    body: [p("Pick a problem by difficulty or topic, write your solution in the browser editor, run it with your own input and submit it to be checked against hidden test cases. Your solved problems and submissions are saved to your account.")],
  });

  add({
    path: "/courses/tcs-codevita",
    title: "TCS CodeVita Crash Course: Lessons, Practice, Mock Tests",
    description: "A complete TCS CodeVita preparation course: lessons on every topic, CodeVita-style problems with hidden tests, solutions in C++, Java and Python, timed mock tests and scorecards.",
    h1: "TCS CodeVita Crash Course",
    ld: [crumbs([["Courses", "/courses"], ["TCS CodeVita Crash Course", "/courses/tcs-codevita"]])],
    body: [p("Learn every topic CodeVita tests with structured lessons and coding patterns, then practise and sit timed mock tests."), p("Practise CodeVita-style coding problems in a contest-style environment: problem on the left, editor on the right, C, C++, Java or Python, custom input, sample and hidden test cases, time and memory, and a scorecard after every submission."), p("Anobyt is an independent practice platform and is not affiliated with TCS. Practice scores are not official CodeVita results.")],
  });

  add({
    path: "/tests",
    title: "Mock tests with results, rank and solutions",
    description: "Timed mock tests for college placements, class 11 and 12, JEE and government exams. See your score, rank, weak topics and solutions.",
    h1: "Mock tests",
    body: [p("Take timed tests for your track. Your answers save as you go; after you submit you see your score, the solutions and how you are doing by subject and topic.")],
  });

  add({
    path: "/prepare",
    title: "Prepare with Anobyt: school, college and government exams",
    description: "Pick who you are: school student, college student or government exam aspirant, and get the tests, practice and mentors made for you.",
    h1: "Who are you?",
    body: [ul([`${a("/junior", "School students")}: coding and AI workshops.`, `${a("/colleges", "College students")}: coding problems, tests, mock interviews and placement preparation.`, `${a("/government-exams", "Government exam aspirants")}: exam guides, tests and preparation.`])],
  });

  add({
    path: "/placement",
    title: "Placement Guide",
    description: "Everything students need for campus placements, from the first resume to the offer letter: aptitude, coding rounds, interviews and company preparation.",
    h1: "Campus placement guide",
    body: [p("A step-by-step guide to campus placements: building your resume, aptitude and coding rounds, technical and HR interviews, and preparing for specific companies."), p(`See also the ${a("/companies", "company hiring guides")} and ${a("/book", "book a mock interview")}.`)],
  });

  add({
    path: "/companies",
    title: "Companies and Their Hiring Process",
    description: `Hiring process guides for ${COMPANIES.length} companies on Anobyt: typical rounds, topics to prepare and tips, from TCS and Infosys to Amazon, Google and Microsoft.`,
    h1: "Company-wise hiring process guides",
    body: [p(`Typical hiring rounds, topics to prepare and tips for ${COMPANIES.length} companies that hire freshers.`), ul(COMPANIES.map((c) => `${a(`/companies/${c.id}`, `${c.name} hiring process`)}: ${esc(c.category)}`))],
  });
  for (const c of COMPANIES)
    add({
      path: `/companies/${c.id}`,
      title: `${c.name} Hiring Process and Interview Rounds`,
      description: clip(`${c.name} hiring process for freshers: ${c.rounds.map((r) => r.title).join(", ")}. ${c.summary}`),
      h1: `${c.name} hiring process`,
      priority: "0.6",
      changefreq: "monthly",
      body: [
        p(c.summary),
        "<h2>Typical rounds</h2>",
        `<ol>${c.rounds.map((r) => `<li><strong>${esc(r.title)}</strong>: ${esc(r.detail)}</li>`).join("")}</ol>`,
        "<h2>Topics to prepare</h2>",
        ul(c.topics.map(esc)),
        "<h2>Tip</h2>",
        p(c.tip),
        `<p><small>${esc(COMPANY_DISCLAIMER)}</small></p>`,
        p(`${a("/book", `Book a mock interview for ${c.name}`)} · ${a("/companies", "All companies")}`),
      ],
      ld: [crumbs([["Companies", "/companies"], [c.name, `/companies/${c.id}`]])],
    });

  add({
    path: "/courses",
    title: "Courses",
    description: "Free and premium learning tracks on Anobyt for every year of college, from programming foundations to company preparation.",
    h1: "Courses",
    body: [ul([`${a("/courses/tcs-codevita", "TCS CodeVita Crash Course")}: lessons, CodeVita-style practice, PYQs and timed mock tests.`, ...courses.map((c) => `${a(`/courses/${c.id}`, c.title)}${c.summary ? `: ${esc(c.summary)}` : ""}`)])],
    ld: [
      {
        "@type": "ItemList",
        itemListElement: courses.map((c, i) => ({ "@type": "ListItem", position: i + 1, url: `${SITE}/courses/${c.id}`, name: c.title })),
      },
    ],
  });
  for (const c of courses)
    add({
      path: `/courses/${c.id}`,
      title: c.title,
      description: clip(c.summary || `${c.title}: a learning track on Anobyt.`),
      h1: c.title,
      priority: "0.6",
      body: [c.level ? p(`Level: ${c.level} · ${c.tier === "premium" ? "Premium" : "Free"}`) : "", p(c.summary || ""), p(a("/courses", "All courses"))],
      ld: [
        crumbs([["Courses", "/courses"], [c.title, `/courses/${c.id}`]]),
        { "@type": "Course", name: c.title, description: c.summary || c.title, provider: { "@id": `${SITE}/#organization` }, url: `${SITE}/courses/${c.id}`, isAccessibleForFree: c.tier !== "premium" },
      ],
    });

  add({
    path: "/talks",
    title: "Tech Talks and Events",
    description: "Upcoming tech talks, workshops, webinars and mock interview drives from Anobyt mentors, online and on campus.",
    h1: "Tech talks and events",
    body: [events.length ? ul(events.map((e) => `${a(`/talks/${e.id}`, e.title)}${e.summary ? `: ${esc(e.summary)}` : ""}`)) : p("New talks, workshops and mock interview drives are announced here.")],
  });
  for (const e of events)
    add({
      path: `/talks/${e.id}`,
      title: e.title,
      description: clip(e.summary || e.description || `${e.title}: an Anobyt event.`),
      h1: e.title,
      priority: "0.5",
      body: [p(e.summary || e.description || ""), p(a("/talks", "All events"))],
      ld: [crumbs([["Tech talks", "/talks"], [e.title, `/talks/${e.id}`]])],
    });

  add({
    path: "/faq",
    title: "FAQ",
    description: "Answers to common questions about Anobyt: booking mock interviews, mentors, pricing, rescheduling and onboarding your college.",
    h1: "Frequently asked questions",
    body: faqs.map((f) => `<h2>${esc(f.q)}</h2>${p(f.a)}`),
    ld: [faqLd(faqs)],
  });

  add({
    path: "/about",
    title: "About Anobyt and Contact Us",
    description: "Anobyt helps college students prepare for placements with coding problems, courses, tests and mock interviews. Contact the Anobyt team.",
    h1: "About Anobyt",
    priority: "0.8",
    body: [
      p("Anobyt (anobyt.in) helps college students prepare for placements and internships with coding problems, learning modules, tests, company hiring guides and 1:1 mock interviews with working professionals. Colleges use Anobyt to run tests and mock interviews for whole batches, and Anobyt Junior brings coding and AI workshops to schools."),
      `<h2 id="contact">Contact us</h2>${p(`Email ${EMAILS.join(" or ")} for questions, feedback or partnerships.`)}`,
    ],
  });

  add({
    path: "/junior",
    title: "Anobyt Junior | Coding & AI Workshops for Schools (Classes 6 to 12)",
    description:
      "Anobyt Junior runs fun, hands-on coding, AI, game design, web design and cyber safety workshops for schools, for classes 6 to 12. On campus or online, with certificates for every student.",
    h1: "Anobyt Junior: coding and AI workshops for schools",
    priority: "0.8",
    body: [
      p("Anobyt Junior runs hands-on workshops for school students in classes 6 to 12: coding, AI, game design, web design and cyber safety. Workshops run on campus or online, and every student gets a certificate."),
      p(`Schools can book a workshop from this page. For questions, email ${EMAILS.join(" or ")}.`),
    ],
  });

  // Built as /government-exams.html. gov.anobyt.in shows the same page (client-side), but the
  // canonical stays here: the static Worker serves the homepage HTML at gov.anobyt.in/.
  add({
    path: "/government-exams",
    title: "Government Jobs, Results & Exam Preparation | Anobyt",
    description:
      "Latest government vacancies and results, plus preparation for SSC, Banking, Railways, UPSC and state exams: workshops, mock tests and mentorship from Anobyt.",
    h1: "Latest government jobs and results",
    priority: "0.8",
    body: [
      p("Anobyt runs workshops for colleges, coaching institutes and study groups preparing for government exams: a single session, a crash course or an exam-season programme, on site or online."),
      ul(["Quant shortcuts", "Reasoning in record time", "English that scores", "General awareness and current affairs", "Computer awareness", "Exam strategy and time plan", "Mock test day", "Interview and personality test"].map(esc)),
      `<h2>Exams covered</h2>${GOVT_EXAMS.map(([, title, desc, list]) => `<h3>${esc(title)}</h3>${p(`${desc} ${list.join(", ")}.`)}`).join("")}`,
      `<h2>Questions institutes ask us</h2>${GOVT_FAQ.map(([q, ans]) => `<h3>${esc(q)}</h3>${p(ans)}`).join("")}`,
      p(`To book a workshop, send a request from this page or email ${EMAILS.join(" or ")}.`),
    ],
    ld: [faqLd(GOVT_FAQ.map(([q, ans]) => ({ q, a: ans })))],
  });

  add({
    path: "/pricing",
    title: "Pricing: Anobyt Starter, Growth and Elite",
    description: "Compare Anobyt plans for college students, class 11 and 12, JEE and government exam aspirants: mock tests, interviews, mentoring, projects and more.",
    h1: "Plans that grow with your preparation",
    priority: "0.6",
    body: [p("Compare what each Anobyt plan includes for your track. Prices are shown on this page when a plan is available to buy.")],
  });

  return list;
}

// ---------------------------------------------------------------- HTML

function setTag(html, re, replacement) {
  if (!re.test(html)) throw new Error(`prerender: template is missing ${re}`);
  return html.replace(re, replacement);
}

/** "<title> | Anobyt", dropping the suffix (then trimming) when it would go past 60 characters. */
export function fitTitle(t) {
  const withName = t.includes(NAME) ? t : `${t} | ${NAME}`;
  if (withName.length <= 60) return withName;
  return t.length <= 60 ? t : clip(t, 60);
}

function render(template, pg) {
  const url = pageUrl(pg);
  const title = fitTitle(pg.title);
  // Search results show about 155 characters of the description.
  pg = { ...pg, description: clip(pg.description, 155) };
  const ld = { "@context": "https://schema.org", "@graph": [ORG, WEBSITE, { "@type": "WebPage", "@id": `${url}#webpage`, url, name: title, description: pg.description, isPartOf: { "@id": `${SITE}/#website` }, about: { "@id": `${SITE}/#organization` }, dateModified: TODAY, inLanguage: "en-IN" }, ...(pg.ld || [])] };

  let html = template;
  html = setTag(html, /<title>[^<]*<\/title>/, `<title>${esc(title)}</title>`);
  html = setTag(html, /<meta name="description"[^>]*>/, `<meta name="description" content="${esc(pg.description)}" />`);
  html = setTag(html, /<link rel="canonical"[^>]*>/, `<link rel="canonical" href="${esc(url)}" />`);
  html = setTag(html, /<meta property="og:title"[^>]*>/, `<meta property="og:title" content="${esc(title)}" />`);
  html = setTag(html, /<meta property="og:description"[^>]*>/, `<meta property="og:description" content="${esc(pg.description)}" />`);
  html = setTag(html, /<meta property="og:url"[^>]*>/, `<meta property="og:url" content="${esc(url)}" />`);
  html = setTag(html, /<meta name="twitter:title"[^>]*>/, `<meta name="twitter:title" content="${esc(title)}" />`);
  html = setTag(html, /<meta name="twitter:description"[^>]*>/, `<meta name="twitter:description" content="${esc(pg.description)}" />`);
  html = setTag(html, /<script type="application\/ld\+json">[\s\S]*?<\/script>/, `<script type="application/ld+json">${JSON.stringify(ld).replace(/</g, "\\u003c")}</script>`);

  const nav = `<nav aria-label="Anobyt">${NAV.map(([href, text]) => a(href, text)).join(" · ")}</nav>`;
  const content = `<main class="page prerendered"><div class="wrap">${nav}<h1>${esc(pg.h1)}</h1>${pg.body.filter(Boolean).join("")}<p class="updated">Last updated ${UPDATED}</p></div></main>`;
  return setTag(html, /<div id="root"><\/div>/, `<div id="root">${content}</div>`);
}

/** The shell for every route that isn't pre-built: no canonical (React sets the right one). */
function shell(template) {
  let html = template.replace(/<link rel="canonical"[^>]*>\s*/, "");
  html = html.replace(/<meta property="og:url"[^>]*>\s*/, "");
  return html;
}

// ---------------------------------------------------------------- files for crawlers

function sitemap(list) {
  const urls = list
    .map((pg) => `  <url>\n    <loc>${pageUrl(pg)}</loc>\n    <lastmod>${TODAY}</lastmod>\n    <changefreq>${pg.changefreq || "weekly"}</changefreq>\n    <priority>${pg.priority || "0.8"}</priority>\n  </url>`)
    .join("\n");
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`;
}

// Signed-in and one-off pages that shouldn't show up in search.
const PRIVATE = ["/admin", "/account", "/trainer", "/workspace", "/mentor", "/join-batch/", "/login", "/signup", "/forgot-password", "/auth/", "/verify-email", "/reset-password", "/exam/", "/t/", "/results/", "/assessment/", "/take", "/code-room/", "/interview-report/", "/ms-auth.html"];
// AI and search crawlers, listed so it's explicit they're welcome.
const BOTS = ["Googlebot", "Bingbot", "GPTBot", "ChatGPT-User", "OAI-SearchBot", "ClaudeBot", "Claude-User", "Claude-SearchBot", "anthropic-ai", "PerplexityBot", "Perplexity-User", "Google-Extended", "Applebot", "Applebot-Extended", "CCBot", "meta-externalagent", "DuckDuckBot", "YandexBot"];

function robots() {
  const rules = (agent) => [`User-agent: ${agent}`, "Allow: /", ...PRIVATE.map((x) => `Disallow: ${x}`)].join("\n");
  return `${BOTS.map(rules).join("\n\n")}\n\n${rules("*")}\n\nSitemap: ${SITE}/sitemap.xml\n`;
}

function llms(list, faqs, full) {
  const main = list.filter((pg) => !/^\/(companies|courses|talks|problems\/year)\/./.test(pg.path));
  const lines = [
    `# ${NAME}`,
    "",
    `> ${NAME} (anobyt.in) is an Indian ed-tech platform that helps college students get placement-ready: 1:1 mock interviews and mentorship with working professionals, coding problems with an online judge, a free online compiler, MCQ and coding tests, company-wise hiring guides and courses. Colleges and placement cells use it to onboard whole batches for proctored tests, mock interviews with trainers and section-wise score cards.`,
    "",
    `- Website: ${SITE}`,
    `- Contact: ${EMAILS.join(", ")}`,
    `- Also written as: ${ALT_NAMES.join(", ")}`,
    "",
    "## Pages",
    "",
    ...main.map((pg) => `- [${pg.title}](${pageUrl(pg)}): ${pg.description}`),
    "",
    "## Company hiring guides",
    "",
    ...(full ? COMPANIES.map((c) => `- [${c.name} hiring process](${SITE}/companies/${c.id}): ${c.summary}`) : [`- [All ${COMPANIES.length} companies](${SITE}/companies)`]),
    "",
    "## FAQ",
    "",
    ...faqs.flatMap((f) => [`### ${f.q}`, "", f.a, ""]),
  ];
  if (full)
    lines.push(
      "## Company details",
      "",
      ...COMPANIES.flatMap((c) => [`### ${c.name} (${c.category})`, "", c.summary, "", ...c.rounds.map((r) => `- ${r.title}: ${r.detail}`), "", `Topics: ${c.topics.join(", ")}`, "", `Tip: ${c.tip}`, ""]),
    );
  return lines.join("\n");
}

// ---------------------------------------------------------------- main

const template = await readFile(join(DIST, "index.html"), "utf8");
const [faqs, courses, events] = await Promise.all([live("faqs", DEFAULT_FAQS.filter((f) => f.published !== false)), live("courses", DEFAULT_COURSES), live("events", [])]);
// The CodeVita crash course itself owns /courses/tcs-codevita (added above); CMS copies of it get no page of their own.
const list = pages({ faqs, courses: courses.filter((c) => !/codevita/i.test(c.id)), events });

// The shell first (from the untouched template), then the pages, which overwrite index.html.
await writeFile(join(DIST, "app.html"), shell(template));
for (const pg of list) {
  // /companies/tcs -> companies/tcs.html: Netlify serves it at the same address with a 200.
  // (A companies/tcs/index.html folder makes Netlify 301 to a trailing-slash URL instead.)
  const file = pg.path === "/" ? join(DIST, "index.html") : join(DIST, `${pg.path}.html`);
  await mkdir(dirname(file), { recursive: true });
  await writeFile(file, render(template, pg));
}
await writeFile(join(DIST, "sitemap.xml"), sitemap(list));
await writeFile(join(DIST, "robots.txt"), robots());
await writeFile(join(DIST, "llms.txt"), llms(list, faqs, false));
await writeFile(join(DIST, "llms-full.txt"), llms(list, faqs, true));
console.log(`prerender: ${list.length} pages, sitemap, robots.txt, llms.txt (${courses.length} courses, ${events.length} events, ${faqs.length} FAQs)`);
