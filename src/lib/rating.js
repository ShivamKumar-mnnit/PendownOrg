// Contest rating tiers. The rating is the sum of the student's assessment scores, up to 5000.

export const RATING_MAX = 5000;

export const TIERS = [
  { name: "Beginner", from: 0, color: "#6b7280" },
  { name: "Intermediate", from: 500, color: "#16a34a" },
  { name: "Specialist", from: 1000, color: "#0891b2" },
  { name: "Expert", from: 1500, color: "#2563eb" },
  { name: "Master", from: 2000, color: "#7c3aed" },
  { name: "Anobyt Champ 1", from: 3000, color: "#ea580c" },
  { name: "Anobyt Champ 2", from: 4000, color: "#dc2626" },
];

export function tierOf(rating) {
  let t = TIERS[0];
  for (const x of TIERS) if (rating >= x.from) t = x;
  return t;
}

/** The tier after the given one, or null at the top. */
export function nextTier(rating) {
  return TIERS.find((x) => x.from > rating) || null;
}

export const fmtRating = (n) => Math.round(n || 0).toLocaleString("en-IN");
