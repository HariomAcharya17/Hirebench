import "server-only";

export const MAX_RESUME_BYTES = 5 * 1024 * 1024;
export const MIN_RESUME_CHARS = 300;
export const MAX_RESUME_CHARS = 20_000;

export class ResumeError extends Error {}

/** Reads text from a PDF, DOCX or plain-text resume. Checks the real file type, not just the name. */
export async function extractResumeText(file: File): Promise<string> {
  if (file.size === 0) throw new ResumeError("That file is empty.");
  if (file.size > MAX_RESUME_BYTES) throw new ResumeError("Resumes can be up to 5 MB.");
  const buf = new Uint8Array(await file.arrayBuffer());
  const head = String.fromCharCode(...buf.slice(0, 5));

  let text: string;
  if (head.startsWith("%PDF")) {
    const { extractText, getDocumentProxy } = await import("unpdf");
    try {
      const pdf = await getDocumentProxy(buf);
      if (pdf.numPages > 20) throw new ResumeError("That PDF has more than 20 pages. Upload just your resume.");
      ({ text } = await extractText(pdf, { mergePages: true }));
    } catch (e) {
      if (e instanceof ResumeError) throw e;
      throw new ResumeError("We couldn't read that PDF. It may be password-protected or damaged.");
    }
  } else if (head.startsWith("PK") && /\.docx$/i.test(file.name)) {
    const mammoth = await import("mammoth");
    try {
      ({ value: text } = await mammoth.extractRawText({ buffer: Buffer.from(buf) }));
    } catch {
      throw new ResumeError("We couldn't read that Word file.");
    }
  } else if (/\.(txt|md)$/i.test(file.name) && !buf.slice(0, 2000).includes(0)) {
    text = new TextDecoder().decode(buf);
  } else {
    throw new ResumeError("Upload a PDF, Word (.docx) or text file.");
  }
  return cleanResumeText(text);
}

export function cleanResumeText(text: string): string {
  const cleaned = text
    .replace(/\r\n?/g, "\n")
    // Zero-width and other invisible characters are a common way to hide text from people.
    .replace(/[​-‏⁠-⁤﻿]/g, "")
    .replace(/[^\S\n]+/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
  if (cleaned.length < MIN_RESUME_CHARS) {
    throw new ResumeError(
      "We found almost no text in that file. If it's a scanned image, export a text PDF from Word or Google Docs, or paste your resume instead.",
    );
  }
  return cleaned.slice(0, MAX_RESUME_CHARS);
}
