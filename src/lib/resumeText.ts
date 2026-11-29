import type { ResumeData } from "./types";

const range = (a: string, b: string) => [a, b].filter((x) => x.trim()).join(" – ");

/** Plain-text version of a builder resume, in the order an ATS reads it. */
export function resumeToText(r: ResumeData): string {
  const out: string[] = [];
  const push = (...lines: string[]) => out.push(...lines.filter((l) => l.trim()));
  push(r.name, r.headline, [r.email, r.phone, r.location, ...r.links].filter((x) => x.trim()).join(" | "));
  if (r.summary.trim()) push("", "SUMMARY", r.summary);
  if (r.experience.length) {
    push("", "EXPERIENCE");
    for (const e of r.experience) push([e.title, e.org].filter(Boolean).join(", ") + (range(e.start, e.end) ? ` (${range(e.start, e.end)})` : ""), e.location, ...e.bullets.map((b) => `- ${b}`));
  }
  if (r.projects.length) {
    push("", "PROJECTS");
    for (const p of r.projects) push(p.name + (p.tech ? ` | ${p.tech}` : ""), p.link, ...p.bullets.map((b) => `- ${b}`));
  }
  if (r.education.length) {
    push("", "EDUCATION");
    for (const e of r.education) push([e.degree, e.school].filter(Boolean).join(", ") + (range(e.start, e.end) ? ` (${range(e.start, e.end)})` : ""), e.detail);
  }
  if (r.skills.some((s) => s.items.trim())) {
    push("", "SKILLS");
    for (const s of r.skills) if (s.items.trim()) push(s.label ? `${s.label}: ${s.items}` : s.items);
  }
  if (r.certifications.some((c) => c.trim())) push("", "CERTIFICATIONS", ...r.certifications.map((c) => `- ${c}`));
  if (r.achievements.some((c) => c.trim())) push("", "ACHIEVEMENTS", ...r.achievements.map((c) => `- ${c}`));
  return out.join("\n").replace(/\n{3,}/g, "\n\n").trim();
}
