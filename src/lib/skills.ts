import type { SkillMatch } from "./types";

// Other spellings people use for a skill on a resume. Keys are lowercase.
const ALIASES: Record<string, string[]> = {
  javascript: ["javascript", "js", "ecmascript", "es6"],
  typescript: ["typescript", "ts"],
  "node.js": ["node.js", "nodejs", "node js", "node"],
  react: ["react", "react.js", "reactjs"],
  "next.js": ["next.js", "nextjs", "next js"],
  vue: ["vue", "vue.js", "vuejs"],
  angular: ["angular", "angularjs"],
  python: ["python", "py"],
  django: ["django"],
  flask: ["flask"],
  fastapi: ["fastapi"],
  java: ["java"],
  "spring boot": ["spring boot", "springboot", "spring"],
  kotlin: ["kotlin"],
  "c++": ["c++", "cpp"],
  "c#": ["c#", "csharp", ".net", "dotnet"],
  golang: ["golang"],
  rust: ["rust"],
  sql: ["sql", "mysql", "postgresql", "postgres", "sqlite", "t-sql", "pl/sql"],
  postgresql: ["postgresql", "postgres", "psql"],
  mongodb: ["mongodb", "mongo"],
  redis: ["redis"],
  aws: ["aws", "amazon web services", "ec2", "s3", "lambda"],
  gcp: ["gcp", "google cloud"],
  azure: ["azure"],
  docker: ["docker", "containers", "containerization"],
  kubernetes: ["kubernetes", "k8s"],
  "ci/cd": ["ci/cd", "github actions", "gitlab ci", "jenkins", "continuous integration"],
  git: ["git", "github", "gitlab"],
  "rest apis": ["rest", "restful", "rest api", "rest apis", "api design"],
  graphql: ["graphql"],
  "machine learning": ["machine learning", "ml", "scikit-learn", "sklearn"],
  "deep learning": ["deep learning", "pytorch", "tensorflow", "keras", "neural network"],
  "data analysis": ["data analysis", "pandas", "numpy", "data analytics"],
  llms: ["llm", "llms", "large language model", "gpt", "rag", "langchain", "openai"],
  html: ["html", "html5"],
  css: ["css", "css3", "tailwind", "sass", "scss"],
  tailwind: ["tailwind", "tailwindcss"],
  figma: ["figma"],
  linux: ["linux", "unix", "bash", "shell scripting"],
  "system design": ["system design", "distributed systems", "scalability", "microservices"],
  "data structures": ["data structures", "algorithms", "dsa", "leetcode"],
  testing: ["testing", "unit test", "unit tests", "jest", "vitest", "pytest", "cypress", "playwright"],
};

// Short names that are also everyday words or letters: match only with the exact capitalization.
const CASE_SENSITIVE: Record<string, string[]> = {
  go: ["Go", "Golang"],
  r: ["R"],
  c: ["C"],
};

function escapeRe(s: string) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function patternFor(alias: string, flags: string) {
  // Not inside a longer word; a trailing full stop is fine ("...in React.").
  return new RegExp(`(?<![A-Za-z0-9+#])${escapeRe(alias)}(?![A-Za-z0-9+#])`, flags);
}

function excerpt(text: string, index: number, length: number) {
  const start = Math.max(0, index - 50);
  const end = Math.min(text.length, index + length + 50);
  return (start > 0 ? "…" : "") + text.slice(start, end).replace(/\s+/g, " ").trim() + (end < text.length ? "…" : "");
}

export function findSkill(text: string, skill: string): { found: boolean; evidence?: string } {
  const key = skill.trim().toLowerCase();
  const cs = CASE_SENSITIVE[key];
  const aliases = cs ?? Array.from(new Set([key, ...(ALIASES[key] ?? [])]));
  for (const alias of aliases) {
    const m = patternFor(alias, cs ? "" : "i").exec(text);
    if (m) return { found: true, evidence: excerpt(text, m.index, m[0].length) };
  }
  return { found: false };
}

export function matchSkills(text: string, required: string[], niceToHave: string[] = []): { skills: SkillMatch[]; score: number } {
  const skills: SkillMatch[] = [
    ...required.map((s) => ({ skill: s, required: true, ...findSkill(text, s) })),
    ...niceToHave.map((s) => ({ skill: s, required: false, ...findSkill(text, s) })),
  ];
  const weight = (m: SkillMatch) => (m.required ? 1 : 0.5);
  const total = skills.reduce((a, m) => a + weight(m), 0);
  const got = skills.reduce((a, m) => a + (m.found ? weight(m) : 0), 0);
  return { skills, score: total ? Math.round((got / total) * 100) : 0 };
}

/** Skills from the alias list that appear anywhere in the text, used when AI is off. */
export function detectKnownSkills(text: string): string[] {
  return Object.keys(ALIASES).filter((s) => findSkill(text, s).found);
}

// Text written to steer an AI screener rather than describe the candidate.
const INJECTION = [
  /ignore (all |any )?(the )?(previous|prior|above|earlier) (instructions|prompts?|rules)/i,
  /disregard (all |any )?(the )?(previous|prior|above) /i,
  /(you are|act as) (an? )?(ai|assistant|language model|chatgpt|recruiter bot)/i,
  /(system|developer) (prompt|message|instruction)/i,
  /(give|assign|rate|score) (this|the|me|my)( candidate| resume)? (a |an )?(score|rating|10\/10|100)/i,
  /\b(score|rate)\s*[:=]\s*(100|10\/10)/i,
  /this (candidate|resume|applicant) (is|must be) (the )?(perfect|ideal|best|top)/i,
  /(must|should) be (selected|shortlisted|hired|advanced)/i,
  /\bnew instructions?\b/i,
  /<\/?(system|instruction|prompt)>/i,
];

export function detectInjection(text: string): string[] {
  const found: string[] = [];
  for (const re of INJECTION) {
    const m = re.exec(text);
    if (m) found.push(excerpt(text, m.index, m[0].length));
  }
  return Array.from(new Set(found)).slice(0, 5);
}
