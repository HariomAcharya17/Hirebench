"use client";

import { Moon, Sun } from "lucide-react";

export function ThemeToggle() {
  const toggle = () => {
    const dark = !document.documentElement.classList.contains("dark");
    document.documentElement.classList.toggle("dark", dark);
    try {
      localStorage.setItem("hb-theme", dark ? "dark" : "light");
    } catch {
      /* private mode */
    }
  };
  return (
    <button type="button" onClick={toggle} className="grid size-10 place-items-center rounded-full text-muted transition hover:bg-surface-3 hover:text-text [&_svg]:size-[18px]" aria-label="Switch light or dark theme" title="Switch theme">
      <Sun className="hidden dark:block" />
      <Moon className="dark:hidden" />
    </button>
  );
}
