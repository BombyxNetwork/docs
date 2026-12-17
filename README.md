# Bombyx documentation

Source of [docs.bombyx.network](https://docs.bombyx.network).

| Directory | Contents |
| --- | --- |
| [docs/en](docs/en/) | English guides, tutorials, references and specifications |
| [docs](docs/) | Chinese translations, served under `/zh` |
| [docs-site](docs-site/) | Next.js site that renders both languages |
| [docs-kit](docs-kit/) | Shared navigation, search and Markdown rendering |
| [docs/pages.json](docs/pages.json) | Page ownership, navigation order and redirects |
| `bombyx` | Submodule: the [bombyx](https://github.com/BombyxNetwork/bombyx) repository, used by tutorial code |

```sh
git clone --recurse-submodules https://github.com/BombyxNetwork/docs.git
cd docs/docs-site
npm ci && npm test && npm run build
```

English is the source. Update it first, then the Chinese translation.

## License

Licensed under the [Apache License 2.0](LICENSE).
