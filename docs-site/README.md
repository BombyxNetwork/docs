# Bombyx Docs

[Bombyx Docs](https://docs.bombyx.network) covers wallets, AI services, mining and node operations. The 14 guides and concepts are available in English and Chinese. Open [Bombyx Developers](https://developers.bombyx.network) for contracts, SDKs and API references.

## Run locally

Use Node.js 22.13 or later. Keep the sibling `docs/` and `docs-kit/` directories and the `kit` symlink in place. Run these commands in `docs-site/`.

```sh
npm ci
npm run typecheck
npm test
npm run build
npm start
```

Open [the local site](http://127.0.0.1:3002). For live editing, run `npm run dev`. To link local sites, copy `.env.example` to `.env.local` before starting development. Remove local overrides before building for public hosting. Set `NEXT_PUBLIC_DOCS_URL` and `NEXT_PUBLIC_DEVELOPERS_URL` to full origins without path prefixes when hosting on different domains.

## Edit a guide

Write the English article under `docs/en/` and its Chinese translation at the matching path under `docs/`. Register the source once in `docs/pages.json`. Group order determines navigation. English pages start at `/` and Chinese pages at `/zh`. Use relative Markdown links, including fragments where appropriate. The shared renderer resolves each link to its destination site and language.

Search with Ctrl+K or ⌘K. Results are local to the current site and language. The last result opens the same search on the other site.

## Static hosting

Publish the contents of `out/` on a host that resolves extensionless paths and honors `_redirects`. The build generates the sitemap, language alternates and permanent redirects for migrated pages and older aliases. Replace the previous output completely so stale HTML cannot shadow redirects. Rebuild after changing Markdown, the catalog or public URLs.
