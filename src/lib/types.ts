// Shapes stored as JSON in the database and shared between server and UI.

export interface ResumeProfile {
  headline: string;
  yearsExperience: number | null;
  skills: string[];
  projects: { name: string; summary: string; tech: string[] }[];
  experience: { role: string; org: string; summary: string }[];
  education: string[];
}

export interface SkillMatch {
  skill: string;
  found: boolean;
  /** Short excerpt of the resume where the skill appears. */
  evidence?: string;
  required: boolean;
}

export interface ScreeningResult {
  method: "ai" | "skills";
  score: number;
  skillScore: number;
  aiScore: number | null;
  skills: SkillMatch[];
  summary: string;
  strengths: { point: string; evidence: string }[];
  gaps: string[];
  /** Phrases that look like instructions aimed at an AI screener. */
  injection: string[];
  passed: boolean;
  threshold: number;
}

export type QuestionKind = "intro" | "project" | "technical" | "scenario" | "behavioral";

export interface InterviewPlanItem {
  kind: QuestionKind;
  topic: string;
  question: string;
  /** Points a strong answer covers. Hidden from the candidate. */
  rubric: string[];
}

export type AnswerQuality = "strong" | "adequate" | "weak" | "off_topic" | "no_answer";

export interface TurnEvaluation {
  /** 0–10, or null when nobody has scored it yet (question-bank mode). */
  score: number | null;
  quality: AnswerQuality | null;
  covered: string[];
  missed: string[];
  note: string;
  injection: boolean;
}

export interface InterviewReport {
  method: "ai" | "manual";
  score: number | null;
  summary: string;
  strengths: string[];
  concerns: string[];
  perQuestion: { topic: string; kind: QuestionKind; score: number | null }[];
  passed: boolean | null;
  threshold: number;
}

export interface IntegrityLog {
  tabSwitches?: number;
  pastes?: number;
  pastedChars?: number;
  focusLostMs?: number;
}

export interface TestOutcome {
  index: number;
  hidden: boolean;
  passed: boolean;
  /** Present only for sample tests, never for hidden ones. */
  input?: string;
  expected?: string;
  actual?: string;
  error?: string;
  logs?: string;
  ms?: number;
}

export interface CodingResult {
  passed: number;
  total: number;
  tests: TestOutcome[];
  /** Compile or runtime problem that stopped every test. */
  fatal?: string;
}

/** Coaching feedback a candidate gets after a mock interview. */
export interface PracticeReport {
  method: "ai" | "self";
  /** 0–10, or null when there was no AI to score answers. */
  score: number | null;
  summary: string;
  strengths: string[];
  improvements: string[];
  perQuestion: {
    topic: string;
    question: string;
    answer: string | null;
    score: number | null;
    /** What went well, from the rubric. */
    covered: string[];
    /** What a strong answer would add. */
    missed: string[];
    tip: string;
  }[];
}

export interface ResumeEntry {
  id: string;
  title: string;
  org: string;
  location: string;
  start: string;
  end: string;
  bullets: string[];
}

export interface ResumeProject {
  id: string;
  name: string;
  tech: string;
  link: string;
  bullets: string[];
}

export interface ResumeEducation {
  id: string;
  degree: string;
  school: string;
  location: string;
  start: string;
  end: string;
  detail: string;
}

/** A resume written in the builder. Every field is plain text. */
export interface ResumeData {
  name: string;
  headline: string;
  email: string;
  phone: string;
  location: string;
  links: string[];
  summary: string;
  experience: ResumeEntry[];
  projects: ResumeProject[];
  education: ResumeEducation[];
  skills: { id: string; label: string; items: string }[];
  certifications: string[];
  achievements: string[];
}

export const RESUME_TEMPLATES = ["classic", "modern", "compact", "executive"] as const;
export type ResumeTemplate = (typeof RESUME_TEMPLATES)[number];
