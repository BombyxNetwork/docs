# Bombyx documentation

This Next.js project renders repository Markdown at build time. It uses the existing fonts, colors, GFM renderer, code highlighting, and clipboard controls.

Run commands from `docs-site/`:

```bash
npm run typecheck
npm test
npm run build
npm start
```

The server listens on `http://127.0.0.1:3002`. Configure site links with `.env.example`. `NEXT_PUBLIC_GITHUB_URL` sets the repository URL. Public environment variables are embedded during the build.

English is the default language. `/guides/<slug>` and `/specs/<slug>` read `docs/en/guides/*.md` and `docs/en/specs/*.md`. `/tutorials` reads `docs/en/tutorials/index.md`; other tutorial Markdown files use `/tutorials/<slug>`. The `code/` directory supplies repository links and does not create document pages.

`/zh/guides/<slug>` and `/zh/specs/<slug>` read `docs/guides/*.md` and `docs/specs/*.md`. `/` and `/zh` list documents by reader task. Titles and descriptions come from Markdown. Unknown documents are appended to Reference. Separate root layouts set `html lang` before hydration. Language links open the matching document or the target language homepage.

`lib/repository-docs.ts` scans the directories and enforces six English sources: `guides/quickstart.md`, `guides/contract-quickstart.md`, `specs/node-rpc.md`, `specs/explorer-api.md`, `specs/contract-idl.md`, and `tutorials/index.md`. Missing required files fail the build with their paths. Rebuild to publish source changes. Routes use `generateStaticParams` with `dynamicParams = false`; the production server serves prerendered documents.

Relative links to published documents become routes in the current language. Other repository files use GitHub `blob/main` links; directories use `tree/main`. Missing targets produce `[docs-link]` build warnings. Raw HTML is not executed. Code fence metadata is omitted from the language label.

Search indexes titles, all headings, and plain body text during the build. Only the current language's index is sent to the browser. Search runs locally, with keyboard navigation and section links. Open search with `⌘K` or `Ctrl+K`. Mobile navigation and contents lists are collapsible.

`next.config.ts` permanently redirects the nine retired article routes. Tests cover directory-derived routes, language links, source links, missing sources, navigation order, Markdown rendering, descriptions, search, and redirects. Browser review artifacts belong in the ignored `.review/` directory.

## Search and social metadata

This is an independent site at `https://docs.bombyx.network`. `NEXT_PUBLIC_DOCS_URL` overrides its public origin at build time; use a full URL with protocol and no subpath. Local navigation can be configured through `.env.example`. Canonical URLs, Open Graph URLs, image URLs, robots.txt, and sitemap.xml use this site's origin.

The 1200×630 PNG at `/og.png` is used for Open Graph and X/Twitter large-image cards. Regenerate it with `node scripts/generate-og.mjs` from this project directory. The script uses the existing Archivo font, final logo, and Sharp supplied by Next.js; no new dependency is required. No unverified social account handle is embedded.

Article titles and descriptions come from the repository Markdown. Language alternates include only actual translations. Chinese routes that display an English fallback canonicalize to the English article and are omitted from the sitemap.

## Reading appearance

The header's sun/moon button switches light and dark themes. The first visit defaults to light mode regardless of the system preference; a manual choice is saved locally as `bombyx-docs-theme` and applied before the page renders. Repository diagrams follow the same theme.

Markdown code blocks share a monospace layout with language labels, copy feedback, and a wrap-lines toggle. Long code scrolls inside the block; copying always uses the original source text.
