import {
  BadgeIndianRupee,
  BookOpen,
  Building2,
  CalendarDays,
  ClipboardCheck,
  Code2,
  Compass,
  HelpCircle,
  Home,
  Info,
  Landmark,
  LayoutDashboard,
  Mic,
  School,
  ShieldCheck,
  Terminal,
  Trophy,
  UserRound,
  Users,
  Video,
} from "lucide-react";
import { COMPANIES } from "../lib/companies";

// Header navigation. Every link points at a page that exists in App.jsx.
//
// - "Prepare" opens the "Who are you?" chooser (TRACKS). Picking a track remembers it
//   (lib/track.js); that track's most important links then head the services panel.
// - "Interview" is a short list (INTERVIEW), also a group in the services panel.
// - "Pricing" is a plain link. The bar shows nothing else.
// - The 9-dot button next to the logo opens the services panel (SERVICES), with search.

/** The four kinds of learners. `category` is the data service's category code. */
export const TRACKS = [
  {
    id: "school",
    emoji: "🏫",
    title: "School students",
    desc: "Classes 6 to 12: coding, AI and robotics workshops, boards and JEE",
    to: "/junior",
    category: "CLASS_11_12",
    links: [
      { to: "/junior", icon: School, title: "Anobyt Junior", desc: "Workshops and programmes for schools" },
      { to: "/assessments", icon: ClipboardCheck, title: "Assessments", desc: "Live, upcoming and past assessments" },
      { to: "/pricing?for=CLASS_11_12", icon: BadgeIndianRupee, title: "Plans", desc: "Plans for school students" },
    ],
  },
  {
    id: "college",
    emoji: "🎓",
    title: "College students",
    desc: "Coding practice, projects, mock interviews and placements",
    to: "/colleges",
    category: "COLLEGE",
    links: [
      { to: "/problems", icon: Code2, title: "Problems", desc: "Solve, run and submit" },
      { to: "/assessments", icon: ClipboardCheck, title: "Assessments", desc: "Live, upcoming and past assessments" },
      { to: "/compiler", icon: Terminal, title: "Compiler", desc: "Run code in the browser" },
      { to: "/companies", icon: Building2, title: "Companies", desc: "Hiring rounds by company" },
    ],
  },
  {
    id: "gov",
    emoji: "🏛️",
    title: "Government exam preparation",
    desc: "SSC, Banking, Railways, UPSC and state exams",
    to: "/government-exams",
    category: "GOVT_EXAM",
    links: [
      { to: "/government-exams#exams", icon: Landmark, title: "Exams", desc: "SSC, Banking, Railways, UPSC and more" },
      { to: "/assessments", icon: ClipboardCheck, title: "Assessments", desc: "Live, upcoming and past assessments" },
      { to: "/mentors", icon: Users, title: "Mentors", desc: "Guidance from people who cleared exams" },
    ],
  },
  { id: "corporate", emoji: "💼", title: "Working professionals", desc: "Switch roles or upskill at work", soon: true },
];

const INTERVIEW = [
  { to: "/book", icon: Video, title: "Online Interview", desc: "1:1 mock interview with a professional" },
  { to: "/assessments", icon: ClipboardCheck, title: "Assessment", desc: "Live, upcoming and past assessments" },
];

export const MENUS = [
  { label: "Prepare", chooser: true, match: ["/prepare", "/junior", "/colleges", "/government-exams"] },
  { label: "Interview", items: INTERVIEW, match: ["/book", "/assessments"] },
];

// Plain links in the bar, after the menus. No "Home": the logo goes home.
export const AFTER = [
  { to: "/problems", title: "Practice", icon: Code2 },
  { to: "/pricing", title: "Pricing", icon: BadgeIndianRupee },
];

/**
 * Everything on Anobyt, for the services panel and search. `who`: "signedIn", "admin" or
 * "mentor" hides a group from everyone else.
 */
export const SERVICES = [
  {
    title: "Prepare",
    icon: Compass,
    items: [
      ...TRACKS.filter((t) => !t.soon).map((t) => ({ to: t.to, emoji: t.emoji, title: t.title, desc: t.desc })),
      { emoji: "💼", title: "Working professionals", desc: "Corporate switch programme", soon: true },
    ],
  },
  { title: "Interview", icon: Video, items: INTERVIEW },
  {
    title: "Practice",
    icon: Code2,
    items: [
      { to: "/problems", icon: Code2, title: "Coding problems", desc: "Solve, run and submit against hidden tests" },
      { to: "/assessments", icon: ClipboardCheck, title: "Assessments", desc: "Timed assessments with a contest rating" },
      { to: "/compiler", icon: Terminal, title: "Online compiler", desc: "C, C++, Java, Python and JavaScript" },
      { to: "/courses/tcs-codevita", icon: Trophy, title: "TCS CodeVita", desc: "Crash course, practice and PYQs" },
    ],
  },
  {
    title: "Learn",
    icon: BookOpen,
    items: [
      { to: "/courses", icon: BookOpen, title: "Courses", desc: "Free and premium tracks" },
      { to: "/placement", icon: Compass, title: "Placement guide", desc: "Stages, resume and HR prep" },
      { to: "/companies", icon: Building2, title: "Company wise prep", desc: "Hiring rounds by company" },
      { to: "/talks", icon: CalendarDays, title: "Tech talks and events", desc: "Workshops and mock drives" },
    ],
  },
  {
    title: "Mentorship",
    icon: Users,
    items: [
      { to: "/mentors", icon: Users, title: "Mentors", desc: "Industry mentors by domain" },
      { to: "/book", icon: Mic, title: "Mock interviews", desc: "1:1 with working professionals" },
    ],
  },
  {
    title: "Your account",
    icon: UserRound,
    who: "signedIn",
    items: [
      { to: "/account", icon: LayoutDashboard, title: "Dashboard", desc: "Your details, requests and activity" },
    ],
  },
  { title: "Mentor area", icon: ShieldCheck, who: "mentor", items: [{ to: "/mentor", icon: ShieldCheck, title: "Mentor area", desc: "Doubts, reviews and sessions" }] },
  { title: "Admin", icon: ShieldCheck, who: "admin", items: [{ to: "/admin", icon: ShieldCheck, title: "Admin area", desc: "Students, plans, requests and more" }, { to: "/assessments/dashboard", icon: LayoutDashboard, title: "Assessment dashboard", desc: "Create assessments, scores and analytics" }] },
  {
    title: "Anobyt",
    icon: Info,
    items: [
      { to: "/pricing", icon: BadgeIndianRupee, title: "Pricing", desc: "Plans and a full comparison" },
      { to: "/about", icon: Info, title: "About and contact", desc: "Who we are, how to reach us" },
      { to: "/faq", icon: HelpCircle, title: "FAQ", desc: "Common questions" },
    ],
  },
];

/** Groups the current person can see; the chosen track's links come first. */
export const servicesFor = ({ user, admin, mentor, track }) => [
  ...(track ? [{ title: `For you: ${track.title}`, icon: Compass, items: track.links }] : []),
  ...SERVICES.filter((g) => !g.who || (g.who === "signedIn" && user) || (g.who === "admin" && admin) || (g.who === "mentor" && mentor)),
];

// Everything the search box can find: every service plus the company pages.
export const SEARCH_INDEX = [
  { to: "/", title: "Home", icon: Home, desc: "Start page", section: "Pages" },
  ...SERVICES.filter((g) => !g.who).flatMap((g) => g.items.filter((it) => !it.soon).map((it) => ({ ...it, icon: it.icon || School, section: g.title }))),
  ...COMPANIES.map((c) => ({ to: `/companies/${c.id}`, company: c, title: c.name, desc: c.category, section: "Companies" })),
  { to: "/account", icon: UserRound, title: "Account", desc: "Sign in, profile and dashboard", section: "Pages" },
  { to: "/government-exams#models", icon: Landmark, title: "Govt exam preparation cell", desc: "We set it up on your campus", section: "Prepare" },
];
