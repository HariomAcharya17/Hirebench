"use client";

import { javascript } from "@codemirror/lang-javascript";
import { python } from "@codemirror/lang-python";
import CodeMirror from "@uiw/react-codemirror";
import { useEffect, useState } from "react";

export function CodeEditor({ value, onChange, language, onPaste }: { value: string; onChange: (v: string) => void; language: "javascript" | "python"; onPaste?: (chars: number) => void }) {
  const [dark, setDark] = useState(false);
  useEffect(() => {
    const read = () => setDark(document.documentElement.classList.contains("dark"));
    read();
    const obs = new MutationObserver(read);
    obs.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });
    return () => obs.disconnect();
  }, []);
  return (
    <div className="h-full" onPaste={(e) => onPaste?.(e.clipboardData.getData("text").length)}>
      <CodeMirror
        value={value}
        onChange={onChange}
        height="100%"
        className="h-full text-[13.5px]"
        theme={dark ? "dark" : "light"}
        extensions={[language === "python" ? python() : javascript()]}
        basicSetup={{ tabSize: language === "python" ? 4 : 2, foldGutter: false, highlightActiveLine: true, autocompletion: true }}
        aria-label="Code editor"
      />
    </div>
  );
}
