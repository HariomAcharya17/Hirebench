"use client";

import dynamic from "next/dynamic";
import type { ComponentProps } from "react";
import type { ResumeBuilder } from "./ResumeBuilder";

// The builder reads browser storage on first render and draws PDFs in the browser, so it never renders on the server.
const Builder = dynamic(() => import("./ResumeBuilder").then((m) => m.ResumeBuilder), {
  ssr: false,
  loading: () => <div className="mx-auto max-w-7xl px-4 py-24 text-center text-muted sm:px-6">Loading the resume builder…</div>,
});

export function BuilderLoader(props: ComponentProps<typeof ResumeBuilder>) {
  return <Builder {...props} />;
}
