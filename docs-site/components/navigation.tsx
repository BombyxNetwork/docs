"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { messages, type Language } from "@/lib/i18n";
import { navigationGroups, languageHref } from "@/lib/navigation";
import type { SearchEntry } from "@/lib/search";
import { searchDocs, excerpt } from "@/lib/search";
import type { RepositoryLink } from "@/lib/repository-docs";
import { sites } from "@/lib/sites";
import { ThemeToggle } from "./theme-toggle";
function SearchIcon() { return <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 4.5 4.5"/></svg>; }
export function Navigation({ repositoryDocs, searchIndex, language }: { repositoryDocs: RepositoryLink[]; searchIndex: SearchEntry[]; language: Language }) {
  const t = messages[language];
  const home = language === "en" ? "/" : "/zh";
  const groups = navigationGroups(repositoryDocs, language);
  const pathname = usePathname();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState(0);
  const dialog = useRef<HTMLDialogElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const matches = searchDocs(query, searchIndex, language);
  function openSearch() { setOpen(false); setQuery(""); setSelected(0); dialog.current?.showModal(); input.current?.focus(); }
  function navigate(href: string) { dialog.current?.close(); setOpen(false); router.push(href); }
  useEffect(() => {
    const key = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') { event.preventDefault(); openSearch(); }
    };
    document.addEventListener('keydown', key);
    return () => document.removeEventListener('keydown', key);
  }, []);
  useEffect(() => { document.getElementById(`search-result-${selected}`)?.scrollIntoView({ block: 'nearest' }); }, [selected]);
  return <>
    <header className="site-header">
      <a className="brand" href={sites.home} aria-label={t.home}><span className="brand-icon"/><span>bombyx</span><span className="product-label">{t.shortDocs}</span></a>
      <button className="search-trigger" onClick={openSearch} aria-label={t.search}><SearchIcon/><span>{t.search}</span><kbd>⌘ K</kbd></button>
      <div className="header-actions"><nav className="language-switch" aria-label={t.languages}><a href={languageHref(pathname, 'en', repositoryDocs)} lang="en" aria-current={language === 'en' ? 'page' : undefined}>English</a><span aria-hidden="true">|</span><a href={languageHref(pathname, 'zh', repositoryDocs)} lang="zh-CN" aria-current={language === 'zh' ? 'page' : undefined}>中文</a></nav>
      <button className="mobile-toggle" aria-expanded={open} aria-controls="docs-sidebar" onClick={() => setOpen(!open)}>{open ? t.close : t.menu}</button><ThemeToggle language={language}/></div>
    </header>
    <nav className="docs-tabs" aria-label={t.docs}><Link href={home} aria-current={pathname === home ? 'page' : undefined}>{t.docs}</Link></nav>
    <aside className={`sidebar ${open ? 'is-open' : ''}`} id="docs-sidebar" aria-label={t.docs}>
      <nav aria-label={t.docs}>{groups.map(group => <div className="nav-group" key={group.title}><p>{group.title}</p>{group.documents.map(doc => <Link key={doc.href} href={doc.href} aria-current={pathname === doc.href ? 'page' : undefined} onClick={() => setOpen(false)}>{doc.title}</Link>)}</div>)}</nav>
      <div className="sidebar-bottom"><a href={sites.github}>GitHub</a></div>
    </aside>
    <dialog ref={dialog} className="search-dialog" aria-label={t.search} onClick={event => { if (event.target === event.currentTarget) dialog.current?.close(); }}>
      <div className="search-dialog-inner">
        <div className="search-field"><SearchIcon/><input ref={input} role="combobox" aria-label={t.search} aria-expanded="true" aria-controls="search-results" aria-autocomplete="list" aria-activedescendant={matches.length ? `search-result-${selected}` : undefined} placeholder={t.search} value={query} onChange={event => { setQuery(event.target.value); setSelected(0); }} onKeyDown={event => {
          if (event.key === 'ArrowDown' || event.key === 'ArrowUp') { event.preventDefault(); setSelected(value => matches.length ? (value + (event.key === 'ArrowDown' ? 1 : -1) + matches.length) % matches.length : 0); }
          if (event.key === 'Enter' && matches[selected]) { event.preventDefault(); navigate(matches[selected].href); }
        }}/><button onClick={() => dialog.current?.close()} aria-label={t.closeSearch}>Esc</button></div>
        <div className="search-caption" role="status">{query.trim() ? `${matches.length}${matches.length === 10 ? '+' : ''} ${t.matches}` : t.suggestions}</div>
        <div className="search-options" id="search-results" role="listbox" aria-label={t.results}>{matches.map((match, i) => <div key={match.href} role="option" id={`search-result-${i}`} aria-selected={selected === i} onMouseMove={() => setSelected(i)} onClick={() => navigate(match.href)}><span>{match.context}</span><strong>{match.title}</strong><p>{excerpt(match.text, query)}</p><span className="result-enter" aria-hidden="true">↵</span></div>)}{!matches.length && <div className="search-empty"><p>{t.noResults}</p></div>}</div>
        <footer className="search-help"><span><kbd>↑</kbd><kbd>↓</kbd> {t.navigate}</span><span><kbd>↵</kbd> {t.openResult}</span><span>{t.search}</span></footer>
      </div>
    </dialog>
  </>;
}
