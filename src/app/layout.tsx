import type { Metadata, Viewport } from "next";
import { Geist_Mono, Google_Sans } from "next/font/google";
import { Toaster } from "sonner";
import "./globals.css";

// Next has no metric overrides for Google Sans, so the fallback stack is given directly.
const sans = Google_Sans({ variable: "--font-geist-sans", subsets: ["latin"], adjustFontFallback: false, fallback: ["Roboto", "Arial", "system-ui", "sans-serif"] });
const mono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });

export const metadata: Metadata = {
  title: { default: "Hirebench Careers: find jobs and get hired faster", template: "%s · Hirebench Careers" },
  description: "Hirebench screens resumes with evidence, runs a structured AI interview and a real coding round, and leaves every decision to people.",
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#ffffff" },
    { media: "(prefers-color-scheme: dark)", color: "#1f1f1f" },
  ],
};

// Sets the theme before first paint so the page never flashes the wrong colours.
const themeScript = `try{var t=localStorage.getItem("hb-theme");if(t==="dark"||(!t&&matchMedia("(prefers-color-scheme: dark)").matches))document.documentElement.classList.add("dark")}catch(e){}`;

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${sans.variable} ${mono.variable} antialiased`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body className="min-h-dvh">
        {children}
        <Toaster position="bottom-left" richColors closeButton toastOptions={{ className: "!rounded-xl !text-[13.5px]" }} />
      </body>
    </html>
  );
}
