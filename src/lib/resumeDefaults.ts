import type { ResumeData, ResumeTemplate } from "./types";
import { RESUME_TEMPLATES } from "./types";

export const uid = () => Math.random().toString(36).slice(2, 10);

export const TEMPLATE_INFO: Record<ResumeTemplate, { name: string; blurb: string }> = {
  classic: { name: "Classic", blurb: "Serif, centred header. Safe for any industry." },
  modern: { name: "Modern", blurb: "Clean sans-serif with a copper accent." },
  compact: { name: "Compact", blurb: "Tighter spacing to fit one page." },
  executive: { name: "Executive", blurb: "Spacious, with strong section headings." },
};

export const isTemplate = (t: unknown): t is ResumeTemplate => RESUME_TEMPLATES.includes(t as ResumeTemplate);

export function emptyResume(): ResumeData {
  return {
    name: "",
    headline: "",
    email: "",
    phone: "",
    location: "",
    links: [""],
    summary: "",
    experience: [],
    projects: [],
    education: [],
    skills: [{ id: uid(), label: "Languages", items: "" }, { id: uid(), label: "Tools", items: "" }],
    certifications: [],
    achievements: [],
  };
}

export function sampleResume(): ResumeData {
  return {
    name: "Aarav Sharma",
    headline: "Full-Stack Developer",
    email: "aarav.sharma@example.com",
    phone: "+91 98765 43210",
    location: "Bengaluru, India",
    links: ["linkedin.com/in/aaravsharma", "github.com/aaravsharma"],
    summary: "Full-stack developer with 2 years of experience building React and Node.js products used by 50,000+ people. Cut page load time by 40% and shipped a payments flow that processes ₹2 crore a month.",
    experience: [
      {
        id: uid(),
        title: "Software Engineer",
        org: "Northwind Labs",
        location: "Bengaluru",
        start: "Jul 2023",
        end: "Present",
        bullets: [
          "Built a React and TypeScript checkout used by 50,000 monthly customers, raising conversion by 12%.",
          "Reduced API response time by 35% by adding Redis caching and fixing N+1 queries in PostgreSQL.",
          "Led migration of 30 services to Docker and GitHub Actions, cutting release time from 2 days to 2 hours.",
        ],
      },
      {
        id: uid(),
        title: "Software Engineering Intern",
        org: "Cedar Health",
        location: "Remote",
        start: "Jan 2023",
        end: "Jun 2023",
        bullets: ["Developed 8 REST endpoints in Node.js for appointment booking, covered by 95% test coverage.", "Automated weekly reports with Python, saving the operations team 6 hours a week."],
      },
    ],
    projects: [
      { id: uid(), name: "StudySync", tech: "Next.js, PostgreSQL, WebSockets", link: "github.com/aaravsharma/studysync", bullets: ["Built a real-time study planner with 1,200 student users and live collaboration.", "Designed the schema and indexes to keep queries under 50 ms at 100k rows."] },
    ],
    education: [{ id: uid(), degree: "B.Tech, Computer Science", school: "PES University", location: "Bengaluru", start: "2019", end: "2023", detail: "CGPA 8.6 / 10" }],
    skills: [
      { id: uid(), label: "Languages", items: "JavaScript, TypeScript, Python, SQL" },
      { id: uid(), label: "Frameworks", items: "React, Next.js, Node.js, Express" },
      { id: uid(), label: "Tools", items: "PostgreSQL, Redis, Docker, GitHub Actions, AWS" },
    ],
    certifications: ["AWS Certified Cloud Practitioner (2024)"],
    achievements: ["Winner, Smart India Hackathon 2022 (out of 1,500 teams)"],
  };
}
