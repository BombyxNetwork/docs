'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { messages, type Language } from '../lib/i18n';
import { currentSite, otherSite, sites } from '../lib/sites';
import { searchDocs, crossSearch, excerpt, type SearchEntry } from '../lib/search';
import { loadSearch } from '../lib/load-search';
import { ThemeToggle } from './theme-toggle';
import { Icon } from '../icon';

type Group = { title: string; index?: string; documents: { href: string; title: string }[] };

export function Navigation({ language, groups, indexUrl }: { language: Language; groups: Group[]; indexUrl: string }) {
  const t = messages[language];
  const zh = language === 'zh';
  const home = zh ? '/zh' : '/';
  const path = usePathname();
  const alternate = zh ? path.slice(3) || '/' : '/zh' + (path === '/' ? '' : path);
  const router = useRouter();
  const search = useRef<HTMLDialogElement>(null);
  const drawer = useRef<HTMLDialogElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState('');
  const [selected, select] = useState(0);
  const [index, setIndex] = useState<SearchEntry[] | 'loading' | 'error'>();
  const ready = Array.isArray(index);
  const matches = ready ? searchDocs(query, index, language) : [];

  const destination = otherSite === 'docs' ? 'Docs' : 'Developers';
  const crossHref = crossSearch(sites[otherSite], language, query);
  const crossLabel = zh ? '在 ' + destination + ' 中搜索“' + query + '”' : 'Search “' + query + '” in ' + destination;

  function requestIndex(retry = false) {
    setIndex(previous => Array.isArray(previous) ? previous : 'loading');
    loadSearch(indexUrl, retry).then(setIndex, () => setIndex('error'));
  }

  function showSearch(term = '') {
    requestIndex();
    drawer.current?.close();
    setQuery(term);
    select(0);
    search.current?.showModal();
    input.current?.focus();
  }
  useEffect(() => {
    const term = new URLSearchParams(window.location.search).get('q');
    if (term !== null) showSearch(term);
    function shortcut(event: KeyboardEvent) {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        showSearch();
      }
    }
    window.addEventListener('keydown', shortcut);
    return () => window.removeEventListener('keydown', shortcut);
  }, []);
  useEffect(() => { document.getElementById('result-' + selected)?.scrollIntoView({ block: 'nearest' }); }, [selected]);

  const links = <nav aria-label={t.docs}>
    {groups.map((group, i) => <div className="nav-section" key={group.title}>
      <h2>{group.title}</h2>
      {i === 0 && <Link href={home} aria-current={path === home ? 'page' : undefined} onClick={() => drawer.current?.close()}><Icon name="overview" size={17}/>{zh ? '首页' : 'Overview'}</Link>}
      {group.index && <Link href={group.index} aria-current={path === group.index ? 'page' : undefined} onClick={() => drawer.current?.close()}><Icon name="api" size={17}/>{zh ? '接口目录' : 'API directory'}</Link>}
      {group.documents.map(item => <Link key={item.href} href={item.href} aria-current={path === item.href ? 'page' : undefined} onClick={() => drawer.current?.close()}>{item.title}</Link>)}
    </div>)}
  </nav>;

  return <>
    <header><div className="topbar">
      <button className="mobile icon-button" aria-label={t.menu} aria-haspopup="dialog" onClick={() => drawer.current?.showModal()}><Icon name="menu" size={21}/></button>
      <Link href={home} className="brand" aria-label={t.home}><span className="mark"/>bombyx</Link>
      <nav className="site-switch" aria-label={zh ? '站点' : 'Sites'}>
        <a href={currentSite === 'docs' ? home : sites.docs + home} aria-current={currentSite === 'docs' ? 'true' : undefined}>Docs</a>
        <span aria-hidden="true">|</span>
        <a href={currentSite === 'developers' ? home : sites.developers + home} aria-current={currentSite === 'developers' ? 'true' : undefined}>Developers</a>
      </nav>
      <button className="search-trigger" onClick={() => showSearch()} aria-label={t.search}><Icon name="search"/><span>{t.search}</span><kbd>⌘ K</kbd></button>
      <nav className="top-links" aria-label={zh ? '更多网站' : 'More sites'}>
        <a href={sites.explorer}>{zh ? '浏览器' : 'Explorer'}</a>
        <a href={sites.discord} aria-label="Discord"><Icon name="discord" size={21}/></a>
        <a href={sites.github} aria-label="GitHub"><Icon name="github" size={21}/></a>
      </nav>
      <a className="language-link" href={alternate} lang={zh ? 'en' : 'zh-CN'}>{zh ? 'English' : '中文'}</a>
      <ThemeToggle language={language}/>
    </div></header>
    <aside className="sidebar">{links}</aside>
    <dialog ref={drawer} className="drawer" aria-label={t.menu} onClick={e => { if (e.target === e.currentTarget) drawer.current?.close(); }}>
      <div>
        <button aria-label={t.close} className="icon-button close" onClick={() => drawer.current?.close()}><Icon name="close"/></button>
        {links}
      </div>
    </dialog>
    <dialog ref={search} className="search" aria-label={t.search} onClick={e => { if (e.target === e.currentTarget) search.current?.close(); }}>
      <div className="search-input">
        <Icon name="search" size={21}/>
        <input ref={input} type="search" aria-label={t.search} placeholder={t.search} value={query}
          role="combobox" aria-expanded="true" aria-controls="results" aria-activedescendant={'result-' + selected}
          onChange={event => { setQuery(event.target.value); select(0); }} onKeyDown={event => {
            if (event.nativeEvent.isComposing || !ready) return;
            const count = matches.length + 1;
            if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
              event.preventDefault();
              select((selected + (event.key === 'ArrowDown' ? 1 : -1) + count) % count);
            }
            if (event.key === 'Enter') {
              event.preventDefault();
              search.current?.close();
              if (selected === matches.length) window.location.assign(crossHref);
              else router.push(matches[selected].href);
            }
          }}/>
        <button className="icon-button" aria-label={t.closeSearch} onClick={() => search.current?.close()}><Icon name="close"/></button>
      </div>
      {index === 'loading' && <p className="search-status" role="status">{t.loading}</p>}
      {index === 'error' && <p className="search-status" role="alert">{t.searchError} <button onClick={() => { requestIndex(true); input.current?.focus(); }}>{t.retry}</button></p>}
      <div className="results" id="results" role="listbox" aria-label={t.results}>
        {matches.map((match, i) => <Link href={match.href} key={match.href} role="option" aria-selected={selected === i} id={'result-' + i} onClick={() => search.current?.close()}>
          <span><small>{match.context}</small><strong>{match.title}</strong><span>{excerpt(match.text, query)}</span></span>
        </Link>)}
        {ready && !matches.length && <p role="status">{t.noResults}</p>}
        <a className="cross-search" id={'result-' + matches.length} role="option" aria-selected={selected === matches.length} href={crossHref}>{crossLabel} ↗</a>
      </div>
    </dialog>
  </>;
}
