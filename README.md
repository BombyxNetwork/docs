<div align="center">

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="assets/readme/logo-dark.svg">
  <img src="assets/readme/logo-light.svg" width="96" height="96" alt="Bombyx logo">
</picture>

<h1>Bombyx Docs</h1>

**Guides, tutorials, references and specifications for Bombyx.**

[![docs.bombyx.network](https://img.shields.io/badge/docs-docs.bombyx.network-6d4cf5.svg)](https://docs.bombyx.network) [![Languages: en | zh](https://img.shields.io/badge/languages-en%20%7C%20zh-0f9d7a.svg)](docs/) [![License: Apache-2.0](https://img.shields.io/badge/license-Apache--2.0-blue.svg)](LICENSE)

[**docs.bombyx.network**](https://docs.bombyx.network) · [developers.bombyx.network](https://developers.bombyx.network) · [中文](https://docs.bombyx.network/zh)

</div>

## Get started

<table>
<tr><th width="50%">Run the site</th><th width="50%">Edit a page</th></tr>
<tr><td valign="top">

```sh
git clone --recurse-submodules https://github.com/BombyxNetwork/docs.git
cd docs/docs-site
npm ci && npm test && npm run dev
```

</td><td valign="top">

Pages are Markdown in [docs/en](docs/en/). English is the source: update it first, then the Chinese translation in [docs](docs/). Navigation and redirects live in [docs/pages.json](docs/pages.json).

</td></tr>
</table>

## Layout

| Directory | Contents |
| --- | --- |
| [docs/en](docs/en/) | English guides, tutorials, references and specifications |
| [docs](docs/) | Chinese translations, served under `/zh` |
| [docs-site](docs-site/) | Next.js site that renders both languages |
| [docs-kit](docs-kit/) | Shared navigation, search and Markdown rendering |
| `bombyx` | Submodule: the [bombyx](https://github.com/BombyxNetwork/bombyx) repository, used by tutorial code |

## License

Licensed under the [Apache License 2.0](LICENSE).
