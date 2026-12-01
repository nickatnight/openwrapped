# OpenWrapped

<p align="center">
  <a href="https://github.com/nickatnight/openwrapped/actions/workflows/ci.yml"><img src="https://github.com/nickatnight/openwrapped/actions/workflows/ci.yml/badge.svg?branch=main" alt="CI"></a>
  <a href="https://codecov.io/gh/nickatnight/openwrapped"><img src="https://codecov.io/gh/nickatnight/openwrapped/branch/main/graph/badge.svg" alt="codecov"></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-blue.svg" alt="License: MIT"></a>
</p>

Wrapped-style recaps, as story slides and an MP4 video, made from your own data exports. Your browser reads the files and uploads nothing. Try it at [openwrapped.com](https://openwrapped.com).

## Supported exports

- Netflix: viewing history from your personal information download.
- Uber: rides and Uber Eats orders, either or both, from your data download.
- DoorDash: orders from your copy of your data.

## Privacy

The app parses your files in the browser and never uploads them. The production build's Content Security Policy lets pages load only the site's own files and connect only to Umami Cloud's page-view endpoint, or nowhere at all when no Umami website ID is set at build time. Page-view counting skips visitors who send Do Not Track or Global Privacy Control or who opt out. Read the full policy at [openwrapped.com/privacy.html](https://openwrapped.com/privacy.html).

## Develop

You need Node 24 and pnpm (the version is pinned by `packageManager` in `package.json`).

```sh
pnpm install
pnpm dev        # Vite dev server
pnpm test       # Vitest
pnpm lint       # Biome, then a check for TypeScript suppression comments
pnpm format     # apply Biome formatting and safe fixes
pnpm exec tsc   # type check
pnpm build      # type check, then build to dist/
```

## Contributing

To add a vendor, write a parser in `src/vendors/`, register it in `src/vendors/index.ts`, and add its name to `src/vendors/names.ts` and to the meta description in `index.html`. Add a fixture test like `src/vendors/doordash.test.ts`; shared fixtures live in `src/vendors/fixtures.ts`.
The quality bar for every change is in [CONSTRAINTS.md](CONSTRAINTS.md).

## License

MIT, see [LICENSE](LICENSE).
