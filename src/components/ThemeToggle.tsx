"use client";

import { Moon, Sun } from "lucide-react";
import { buttonClass } from "./ui";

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
    <button type="button" onClick={toggle} className={buttonClass("ghost", "sm", "w-8 px-0")} aria-label="Switch light or dark theme" title="Switch theme">
      <Sun className="hidden dark:block" />
      <Moon className="dark:hidden" />
    </button>
  );
}
