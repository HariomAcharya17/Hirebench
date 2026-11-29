// Rule-based ATS check. Every point comes from a check the candidate can see and fix,
// so the same resume always gets the same score and 100 is reachable.
import { detectKnownSkills, findSkill } from "./skills";

export type AtsCategory = "Contact" | "Sections" | "Keywords" | "Impact" | "Writing" | "Format";

export interface AtsCheck {
  id: string;
  category: AtsCategory;
  label: string;
  points: number;
  max: number;
  /** Shown when the check didn't get full points. */
  fix: string;
  detail?: string;
}

export interface AtsResult {
  score: number;
  grade: "Excellent" | "Good" | "Fair" | "Needs work";
  categories: { name: AtsCategory; points: number; max: number }[];
  checks: AtsCheck[];
  keywords: { target: string; matched: string[]; missing: string[] };
  stats: { words: number; bullets: number; quantified: number; strongVerbs: number };
  weakBullets: string[];
}

const SECTION_PATTERNS: { id: string; label: string; re: RegExp; max: number; fix: string }[] = [
  { id: "summary", label: "Summary or objective", re: /^(professional\s+)?(summary|profile|objective|about me|career objective)\b/im, max: 3, fix: "Add a 2–3 line Summary at the top naming your role, core skills and one result." },
  { id: "experience", label: "Experience or internships", re: /^(work\s+|professional\s+)?(experience|employment|internships?|work history)\b/im, max: 4, fix: "Add an Experience (or Internships) section. Freshers can list internships, freelance or club roles." },
  { id: "education", label: "Education", re: /^(education|academics?|academic (background|qualifications))\b/im, max: 3, fix: "Add an Education section with degree, college and years." },
  { id: "skills", label: "Skills", re: /^(technical\s+|key\s+|core\s+)?(skills|technologies|tech stack|competencies)\b/im, max: 3, fix: "Add a Skills section listing tools and languages as plain comma-separated text." },
  { id: "projects", label: "Projects", re: /^(academic\s+|personal\s+|key\s+)?projects?\b/im, max: 2, fix: "Add a Projects section with 2–3 projects, the tech used and what each achieved." },
];

export const ACTION_VERBS = new Set(
  "achieved accelerated added analyzed analysed architected automated boosted built championed collaborated completed configured contributed converted coordinated created cut debugged decreased defined delivered deployed designed developed directed drove eliminated enabled engineered enhanced established evaluated executed expanded facilitated founded generated grew guided handled identified implemented improved increased initiated integrated introduced launched led maintained managed mentored migrated modernized monitored negotiated optimized optimised orchestrated organized organised overhauled owned partnered pioneered planned presented prototyped published raised redesigned reduced refactored released researched resolved restructured revamped saved scaled secured shipped simplified solved spearheaded standardized streamlined strengthened supported tested trained transformed tuned upgraded validated wrote".split(" "),
);

const CLICHES = ["hardworking", "hard-working", "team player", "go-getter", "detail-oriented", "detail oriented", "self-motivated", "results-driven", "dynamic", "synergy", "think outside the box", "responsible for", "duties included", "references available", "passionate about"];

const BULLET_RE = /^\s*(?:[-•●▪◦*·‣–]|\d+[.)])\s+(.+)$/;

function bulletsOf(text: string): string[] {
  const lines = text.split("\n").map((l) => l.trim());
  const marked = lines.map((l) => BULLET_RE.exec(l)?.[1]).filter((b): b is string => Boolean(b && b.split(/\s+/).length >= 4));
  if (marked.length >= 3) return marked;
  // PDFs often lose bullet characters: fall back to sentence-like lines that start with a verb.
  return lines.filter((l) => l.split(/\s+/).length >= 6 && ACTION_VERBS.has(l.split(/\s+/)[0]!.toLowerCase().replace(/[^a-z]/g, "")));
}

const firstWord = (b: string) => b.split(/\s+/)[0]!.toLowerCase().replace(/[^a-z]/g, "");
const hasNumber = (b: string) => /(\d+(\.\d+)?\s?(%|x|k|m|\+|ms|s|hrs?|hours|users|customers|requests|lakh|crore|cr|l)?)|(\$|₹|€|£)\s?\d/i.test(b);

export function keywordsFor(targetText: string, extra: string[] = []): string[] {
  const set = new Map<string, string>();
  for (const k of [...extra, ...detectKnownSkills(targetText)]) {
    const key = k.trim().toLowerCase();
    if (key && !set.has(key)) set.set(key, k.trim());
  }
  return [...set.values()].slice(0, 30);
}

export function scoreResume(text: string, opts: { keywords: string[]; target: string }): AtsResult {
  const checks: AtsCheck[] = [];
  const add = (c: AtsCheck) => checks.push({ ...c, points: Math.max(0, Math.min(c.max, Math.round(c.points * 10) / 10)) });
  const words = text.split(/\s+/).filter(Boolean).length;
  const head = text.slice(0, 600);

  // Contact (10)
  const email = /[\w.+-]+@[\w-]+\.[\w.]+/.test(text);
  const phone = /(\+?\d[\d\s().-]{8,}\d)/.test(head) || /(\+?\d[\d\s().-]{8,}\d)/.test(text);
  const link = /(linkedin\.com|github\.com|gitlab\.com|behance\.net|dribbble\.com|portfolio|https?:\/\/|www\.)/i.test(text);
  add({ id: "email", category: "Contact", label: "Email address", points: email ? 4 : 0, max: 4, fix: "Add a professional email address in the header." });
  add({ id: "phone", category: "Contact", label: "Phone number", points: phone ? 3 : 0, max: 3, fix: "Add a phone number with country code, e.g. +91 98765 43210." });
  add({ id: "links", category: "Contact", label: "LinkedIn, GitHub or portfolio link", points: link ? 3 : 0, max: 3, fix: "Add a LinkedIn URL, and GitHub or a portfolio for technical and design roles." });

  // Sections (15)
  for (const s of SECTION_PATTERNS) add({ id: `sec-${s.id}`, category: "Sections", label: `${s.label} section`, points: s.re.test(text) ? s.max : 0, max: s.max, fix: s.fix });

  // Keywords (30)
  const matched = opts.keywords.filter((k) => findSkill(text, k).found);
  const missing = opts.keywords.filter((k) => !matched.includes(k));
  const ratio = opts.keywords.length ? matched.length / opts.keywords.length : 0;
  add({
    id: "keywords",
    category: "Keywords",
    label: `Keyword match for ${opts.target}`,
    points: opts.keywords.length ? Math.min(1, ratio / 0.85) * 30 : 0,
    max: 30,
    fix: missing.length ? `Add the missing keywords you genuinely have, inside your experience and project bullets, not only in Skills: ${missing.slice(0, 8).join(", ")}.` : "Add a job description or pick a role to compare keywords.",
    detail: `${matched.length} of ${opts.keywords.length} keywords found. Matching 85% or more earns full points.`,
  });

  // Impact (20)
  const bullets = bulletsOf(text);
  const quantified = bullets.filter(hasNumber).length;
  const strong = bullets.filter((b) => ACTION_VERBS.has(firstWord(b))).length;
  add({ id: "bullets", category: "Impact", label: "Bullet points for achievements", points: Math.min(1, bullets.length / 8) * 4, max: 4, fix: "Describe experience and projects as bullet points (aim for 8+), one achievement per bullet.", detail: `${bullets.length} bullets found.` });
  add({ id: "metrics", category: "Impact", label: "Quantified results", points: bullets.length ? Math.min(1, quantified / bullets.length / 0.5) * 10 : 0, max: 10, fix: "Add numbers to at least half your bullets: users, %, time saved, scale, rank or money.", detail: `${quantified} of ${bullets.length} bullets include a number. 50% or more earns full points.` });
  add({ id: "verbs", category: "Impact", label: "Bullets start with action verbs", points: bullets.length ? Math.min(1, strong / bullets.length / 0.7) * 6 : 0, max: 6, fix: "Start bullets with a strong past-tense verb such as Built, Led, Reduced, Automated or Designed.", detail: `${strong} of ${bullets.length} bullets start with an action verb.` });

  // Writing (15)
  const lengthOk = words >= 300 && words <= 900;
  add({ id: "length", category: "Writing", label: "Length (300–900 words)", points: lengthOk ? 5 : words >= 200 && words <= 1200 ? 2.5 : 0, max: 5, fix: words < 300 ? "Add detail: more bullets with results, projects and skills. Aim for 300–900 words." : "Trim to one or two pages. Cut old or unrelated items. Aim for 300–900 words.", detail: `${words} words.` });
  const longBullets = bullets.filter((b) => b.split(/\s+/).length > 35).length;
  add({ id: "concise", category: "Writing", label: "Concise bullets", points: bullets.length && longBullets === 0 ? 4 : bullets.length ? Math.max(0, 4 - longBullets) : 0, max: 4, fix: "Keep each bullet to one or two lines (under 35 words).", detail: longBullets ? `${longBullets} bullets are too long.` : undefined });
  const pronouns = (text.match(/\b(I|me|my|myself)\b/g) ?? []).length;
  add({ id: "pronouns", category: "Writing", label: "No first-person pronouns", points: pronouns <= 1 ? 3 : pronouns <= 4 ? 1.5 : 0, max: 3, fix: "Drop \"I\", \"me\" and \"my\". Write \"Built a dashboard…\" instead of \"I built a dashboard…\".", detail: pronouns ? `${pronouns} found.` : undefined });
  const cliches = CLICHES.filter((c) => text.toLowerCase().includes(c));
  add({ id: "cliches", category: "Writing", label: "No buzzwords or filler", points: cliches.length === 0 ? 3 : cliches.length <= 2 ? 1.5 : 0, max: 3, fix: `Replace vague phrases with evidence: ${cliches.slice(0, 5).map((c) => `"${c}"`).join(", ")}.`, detail: cliches.length ? `Found: ${cliches.join(", ")}.` : undefined });

  // Format (10)
  const dates = text.match(/\b((jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)[a-z]*\.?\s+\d{4}|\d{1,2}\/\d{4}|\d{4}\s*[-–—]\s*(\d{4}|present|current|now))\b/gi) ?? [];
  add({ id: "dates", category: "Format", label: "Dates on experience and education", points: dates.length >= 2 ? 4 : dates.length === 1 ? 2 : 0, max: 4, fix: "Add start and end dates in one format, e.g. \"Jun 2024 – Present\"." });
  const odd = (text.match(/[^\x09\x0A\x0D\x20-\x7E -ɏ–—‘-”•₹€£]/g) ?? []).length;
  add({ id: "symbols", category: "Format", label: "Plain characters (no icons or graphics)", points: odd <= 5 ? 3 : odd <= 20 ? 1.5 : 0, max: 3, fix: "Remove icons, emoji, rating bars and decorative symbols. Many ATS read them as garbage.", detail: odd ? `${odd} unusual characters found.` : undefined });
  const lines = text.split("\n").filter((l) => l.trim());
  const shortLines = lines.filter((l) => l.trim().split(/\s+/).length <= 2).length;
  const columnHint = lines.length > 20 && shortLines / lines.length > 0.55;
  add({ id: "layout", category: "Format", label: "Single-column layout that reads in order", points: columnHint ? 0 : 3, max: 3, fix: "Use a single-column layout without tables or text boxes. Multi-column designs often scramble in an ATS. The Resume Builder templates are all single-column." });

  const score = Math.round(checks.reduce((a, c) => a + c.points, 0));
  const cats: AtsCategory[] = ["Keywords", "Impact", "Sections", "Writing", "Contact", "Format"];
  return {
    score,
    grade: score >= 85 ? "Excellent" : score >= 70 ? "Good" : score >= 50 ? "Fair" : "Needs work",
    categories: cats.map((name) => ({ name, points: Math.round(checks.filter((c) => c.category === name).reduce((a, c) => a + c.points, 0) * 10) / 10, max: checks.filter((c) => c.category === name).reduce((a, c) => a + c.max, 0) })),
    checks,
    keywords: { target: opts.target, matched, missing },
    stats: { words, bullets: bullets.length, quantified, strongVerbs: strong },
    weakBullets: bullets.filter((b) => !hasNumber(b) || !ACTION_VERBS.has(firstWord(b))).slice(0, 6),
  };
}
