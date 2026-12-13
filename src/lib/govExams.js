// Government exam preparation: shared by the page (src/pages/GovtExams.jsx) and
// scripts/prerender.mjs, so this file must stay plain data (no JSX or icons).

// The page is also served at the root of its own subdomain (functions/_middleware.js).
export const GOV_HOST = "gov.anobyt.in";
export const GOV_URL = `https://${GOV_HOST}/`;
export const isGovHost = () => typeof window !== "undefined" && window.location.hostname === GOV_HOST;

// Exam catalogue: category, title, who it is for, exams covered.
export const GOVT_EXAMS = [
  ["SSC", "SSC CGL, CHSL, MTS and GD", "Central government posts through the Staff Selection Commission.", ["CGL", "CHSL", "MTS", "GD Constable", "CPO", "Stenographer"]],
  ["Banking", "Bank and insurance exams", "Clerk, PO and specialist officer roles in public sector banks.", ["IBPS PO", "IBPS Clerk", "SBI PO", "SBI Clerk", "RBI Grade B", "RRB Officer"]],
  ["Railways", "Railway recruitment", "Technical and non-technical posts across Indian Railways.", ["RRB NTPC", "Group D", "ALP", "JE", "Section Controller"]],
  ["UPSC", "UPSC Civil Services and more", "Prelims, Mains and interview preparation for national services.", ["IAS / CSE", "CDS", "CAPF", "EPFO", "ESE"]],
  ["Defence", "Defence entrance exams", "Written exam and physical preparation for the armed forces.", ["NDA", "Agniveer", "AFCAT", "Territorial Army"]],
  ["Police", "Police and security forces", "State police and paramilitary constable and SI exams.", ["State Police", "SI", "Constable", "Fireman", "Jail Warder"]],
  ["Teaching", "Teacher eligibility and recruitment", "Eligibility tests and recruitment exams for school teachers.", ["CTET", "State TET", "TGT", "PGT", "KVS", "NVS"]],
  ["State", "State PSC and subordinate services", "State commission exams such as PPSC, HPSC, UPPSC and their subordinate boards.", ["State PCS", "PSSSB", "UPSSSC PET", "Patwari", "Clerk"]],
  ["Other", "Other central and state exams", "Food, postal, judicial and other department exams.", ["FCI", "Post Office GDS", "NABARD", "Judiciary", "Court Clerk"]],
];

export const GOVT_FAQ = [
  ["How much does a workshop cost?", "It depends on the format, the number of students and whether it's on campus or online. Send a request and we'll share a clear quote, usually within a day."],
  ["Who usually books these?", "Colleges, coaching institutes, libraries and study centres, and groups of aspirants. Anyone can send the request; we'll confirm the details with you."],
  ["Which exams do you cover?", "SSC, Banking, Railways, UPSC, Defence, Police, Teaching, State PSC and other central and state exams. Most sessions cover the shared sections: quant, reasoning, English and general awareness."],
  ["Do you come to our institute?", "Yes, we run workshops on campus and online. Tell us your city in the form and we'll confirm what works."],
  ["Can it run alongside regular classes?", "Yes. Single workshops fit into a few hours, and longer programmes can use evenings or weekends."],
];
