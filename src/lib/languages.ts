// Languages the live AI interview can be held in. The rest of the site stays English.

export const INTERVIEW_LANGUAGES = ["en", "hi"] as const;
export type InterviewLanguage = (typeof INTERVIEW_LANGUAGES)[number];

export const LANGUAGE_LABELS: Record<InterviewLanguage, { name: string; native: string }> = {
  en: { name: "English", native: "English" },
  hi: { name: "Hindi", native: "हिन्दी" },
};

export const isInterviewLanguage = (v: unknown): v is InterviewLanguage => INTERVIEW_LANGUAGES.includes(v as InterviewLanguage);
