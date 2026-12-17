"use client";
import { useEffect, useState } from "react";
import { messages, type Language } from "../lib/i18n";
export function ReadingTools({ text, source, language }: { text: string; source: string; language: Language }) {
  const t = messages[language];
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => { if (!copied) return; const timer = setTimeout(() => setCopied(false), 2200); return () => clearTimeout(timer); }, [copied]);
  return <div className="reading-tools"><button onClick={async () => { try { await navigator.clipboard.writeText(text); setCopied(true); setError(""); } catch (cause) { setError(String(cause)); } }}><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true"><rect x="8" y="8" width="12" height="13" rx="2"/><path d="M15 8V3H3v12h5"/></svg>{copied ? t.copied : t.copyPage}</button><a href={source} target="_blank" rel="noreferrer">{t.source}</a><span className={error ? 'copy-error' : 'sr-only'} role="status">{error || (copied ? t.copied : '')}</span></div>;
}
export function TableOfContents({ sections, language }: { sections: { id: string; title: string }[]; language: Language }) {
  const [active, setActive] = useState(sections[0]?.id);
  useEffect(() => {
    let frame = 0;
    const update = () => {
      const threshold = 190;
      let current = sections[0]?.id;
      for (const section of sections) { const element = document.getElementById(section.id); if (element && element.getBoundingClientRect().top <= threshold) current = section.id; }
      setActive(current);
      frame = 0;
    };
    const scroll = () => { if (!frame) frame = requestAnimationFrame(update); };
    update(); window.addEventListener('scroll', scroll, { passive: true });
    return () => { window.removeEventListener('scroll', scroll); cancelAnimationFrame(frame); };
  }, [sections]);
  return <nav aria-label={messages[language].sections}>{sections.map(section => <a key={section.id} href={`#${section.id}`} aria-current={active === section.id ? 'location' : undefined}>{section.title}</a>)}</nav>;
}
