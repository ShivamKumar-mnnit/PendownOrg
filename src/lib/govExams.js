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
  ["How many students can the cell handle?", "Any size. A cell can start with one batch of 40 to 60 students and grow to several hundred across exams. For large groups we run parallel batches by exam and level."],
  ["Which exams should we start with?", "We run a short interest survey first. Most colleges start with SSC, Banking and Railways because their syllabus overlaps, then add UPSC, Defence, Police, Teaching or State exams based on demand."],
  ["Do you teach on campus or online?", "Both. Trainers can come to your campus, teach live online, or a mix of the two. Tests run online so results are tracked in one place."],
  ["Can classes run alongside regular college classes?", "Yes. The timetable is planned around your academic calendar, using free periods, evenings or weekends."],
  ["How is it priced?", "It depends on the model, the number of students, the exams and the mode. Send an enquiry and we share a clear proposal, usually within two working days."],
  ["Can individual students join?", "This programme is set up through colleges and groups. If you are a student, ask your college's career services team to contact us, or send us a message and we will guide you."],
];
