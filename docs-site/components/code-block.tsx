"use client";
import { useEffect, useState } from "react";
import { messages, type Language } from "@/lib/i18n";
type Sample = { label: string; text: string };
const labels: Record<string, string> = { bash: 'Shell', sh: 'Shell', shell: 'Shell', console: 'Terminal', rust: 'Rust', rs: 'Rust', typescript: 'TypeScript', ts: 'TypeScript', javascript: 'JavaScript', js: 'JavaScript', python: 'Python', py: 'Python', json: 'JSON', toml: 'TOML', yaml: 'YAML', yml: 'YAML', text: 'Text', plaintext: 'Text' };
function Highlight({ text }: { text: string }) {
  return text.split(/("[^"\n]*"|'[^'\n]*'|\b(?:const|await|import|from|return)\b|--[\w-]+)/g).map((part, index) => <span key={index} className={/^["']/.test(part) ? 'code-string' : /^(?:const|await|import|from|return)$/.test(part) ? 'code-keyword' : part.startsWith('--') ? 'code-flag' : undefined}>{part}</span>);
}
export function CodeBlock({ text, label, language }: Sample & { language: Language }) {
  const t = messages[language];
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState(false);
  const [wrapped, setWrapped] = useState(false);
  const syntax = label.split(/\s+/)[0].toLowerCase();
  const lines = text.split('\n').length;
  useEffect(() => { if (!copied) return; const timer = setTimeout(() => setCopied(false), 2200); return () => clearTimeout(timer); }, [copied]);
  async function copy() { try { await navigator.clipboard.writeText(text); setCopied(true); setError(false); } catch { setError(true); } }
  return <div className="code-block">
    <div className="code-label">
      <div className="code-language"><svg width="16" height="16" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.4" aria-hidden="true"><path d="m6 5-4 5 4 5m8-10 4 5-4 5m-3-12-2 14"/></svg><span>{labels[syntax] || label}</span>{lines > 3 && <span className="code-line-count">{lines} {t.lines}</span>}</div>
      <div className="code-actions"><button type="button" className="code-wrap" aria-label={wrapped ? t.unwrapLines : t.wrapLines} title={wrapped ? t.unwrapLines : t.wrapLines} aria-pressed={wrapped} onClick={() => setWrapped(!wrapped)}><svg width="16" height="16" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.4" aria-hidden="true"><path d="M3 5h14M3 9h11a3 3 0 0 1 0 6h-4m2-2-2 2 2 2M3 15h3"/></svg></button><button type="button" className="code-copy" onClick={copy} aria-label={t.copyCode}><svg width="15" height="15" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.4" aria-hidden="true">{copied ? <path d="m4 10 4 4 8-8"/> : <><rect x="7" y="7" width="10" height="10" rx="2"/><path d="M13 7V3H3v10h4"/></>}</svg><span>{copied ? t.copied : t.copy}</span></button></div>
    </div>
    <pre tabIndex={0} className={wrapped ? 'is-wrapped' : undefined} aria-label={`${labels[syntax] || label} ${t.code}`}><code><Highlight text={text}/></code></pre>
    <span className={error ? 'code-copy-error' : 'sr-only'} role="status">{error ? t.copyFailed : copied ? t.copied : ''}</span>
  </div>;
}
