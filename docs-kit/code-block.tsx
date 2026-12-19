'use client';

import { useEffect, useState, useSyncExternalStore } from 'react';
import { messages, type Language as Locale } from './lib/i18n';
type Sample = { language: string; code: string; title?: string };
import { Icon } from './icon';

const tokens = /("(?:\\.|[^"\\])*"|'[^']*'|\b(?:import|from|const|let|export|pub|fn|use|async|await|new|return|throw|if|as|def|for|in|mut|reel|curl|npm|python3|rustup|cd|source)\b|--?[\w-]+|\b(?:\d[\d_]*n?|u8|u16|u32|u64|usize|true|false)\b|\b[A-Z]\w*|\b\w+(?=\s*[!(])|=>)/g;

function highlight(line: string) {
  const parts = line.split(tokens);
  return parts.map((part, i) => {
    if (i % 2 === 0) return part;
    const kind = /^["']/.test(part) ? 'string'
      : /^(\d|u\d|usize|true|false|-)/.test(part) ? 'number'
      : /^[A-Z]/.test(part) ? 'type'
      : /^\s*[!(]/.test(parts[i + 1]) ? 'function'
      : 'keyword';
    return <span className={'token-' + kind} key={i}>{part}</span>;
  });
}

function Language({ language, title }: { language: string; title?: string }) {
  const icon = language === 'TypeScript' ? 'ts' : language === 'Python' ? 'python'
    : language === 'Terminal' || language === 'cURL' ? 'terminal' : 'code';
  return <><Icon name={icon} size={17}/>{title ? <span className="code-title">{title}</span> : language}</>;
}

const subscribe = () => () => {};

export function SdkCodeBlock({ sample, locale }: { sample: Sample; locale: Locale }) {
  const hydrated = useSyncExternalStore(subscribe, () => true, () => false);
  return hydrated ? <CodeBlock samples={[sample]} locale={locale} /> :
    <div className="code-block" data-language={sample.language}><pre><code>{sample.code}</code></pre></div>;
}

export function CodeBlock({ samples, locale }: { samples: Sample[]; locale: Locale }) {
  const t = messages[locale];
  const [selected, setSelected] = useState(0);
  const [wrap, setWrap] = useState(false);
  const [status, setStatus] = useState('');
  const { code, language, title } = samples[selected];

  useEffect(() => {
    if (!status) return;
    const timer = setTimeout(() => setStatus(''), 2000);
    return () => clearTimeout(timer);
  }, [status]);

  async function copy() {
    try {
      await navigator.clipboard.writeText(code);
      setStatus(t.copied);
    } catch {
      setStatus(t.copyFailed);
    }
  }

  return <div className="code-block">
    <div className="code-bar">
      {samples.length === 1 ? <span className="language" title={title && language}><Language language={language} title={title}/></span> :
        <div className="languages" role="group" aria-label={locale === "zh" ? "代码语言" : "Code language"}>
          {samples.map(({ language }, i) => <button className="language" key={language} aria-pressed={i === selected} onClick={() => { setSelected(i); setStatus(''); }}>
            <Language language={language}/>
          </button>)}
        </div>}
      <div className="code-actions">
        <button className="icon-button" aria-label={wrap ? t.unwrapLines : t.wrapLines} title={wrap ? t.unwrapLines : t.wrapLines} aria-pressed={wrap} onClick={() => setWrap(!wrap)}><Icon name="wrap"/></button>
        <button className="icon-button" aria-label={t.copyCode} title={t.copyCode} onClick={copy}><Icon name={status === t.copied ? 'check' : 'copy'} size={17}/></button>
      </div>
    </div>
    <div className="code-panes">
      {samples.map(({ language, code }, index) => (
        <pre key={language} className={wrap ? 'wrapped' : ''} tabIndex={0} aria-label={language + ' ' + t.code} aria-hidden={index !== selected}>
          <code>{code.split('\n').map((line, i, lines) =>
            <span className="line" key={i}>{highlight(line)}{i < lines.length - 1 && '\n'}</span>
          )}</code>
        </pre>
      ))}
    </div>
    <span className="copy-status" role="status">{status}</span>
  </div>;
}
