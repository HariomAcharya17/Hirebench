import type { Stage } from "@/db/schema";

export const STAGE_INFO: Record<Stage, { label: string; tone: "neutral" | "accent" | "good" | "warn" | "bad"; candidate: string }> = {
  screening: { label: "Screening", tone: "neutral", candidate: "We're reading your resume." },
  interview: { label: "AI interview", tone: "accent", candidate: "You're invited to the interview." },
  coding: { label: "Coding round", tone: "accent", candidate: "You're invited to the coding round." },
  review: { label: "Team review", tone: "warn", candidate: "The hiring team is reviewing your application." },
  hr: { label: "HR round", tone: "accent", candidate: "Your HR conversation is scheduled." },
  offer: { label: "Offer", tone: "good", candidate: "You have an offer." },
  hired: { label: "Hired", tone: "good", candidate: "Welcome aboard." },
  rejected: { label: "Not selected", tone: "bad", candidate: "The team decided not to move forward this time." },
  withdrawn: { label: "Withdrawn", tone: "neutral", candidate: "You withdrew this application." },
};

/** The path shown on the candidate's progress bar. */
export const PIPELINE: Stage[] = ["screening", "interview", "coding", "review", "hr", "offer"];

export const CLOSED: Stage[] = ["hired", "rejected", "withdrawn"];
