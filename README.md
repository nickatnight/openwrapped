# OpenWrapped

<p align="center">
  <a href="https://github.com/nickatnight/openwrapped/actions/workflows/ci.yml"><img src="https://github.com/nickatnight/openwrapped/actions/workflows/ci.yml/badge.svg?branch=main" alt="CI"></a>
  <a href="https://codecov.io/gh/nickatnight/openwrapped"><img src="https://codecov.io/gh/nickatnight/openwrapped/branch/main/graph/badge.svg" alt="codecov"></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-blue.svg" alt="License: MIT"></a>
</p>

Wrapped-style recaps, as an MP4 video and PNG cards, made from your own data exports or a GitHub, GitLab or Hacker News handle. Every card and the video carry openwrapped.com in a pill. Your browser reads your files and never uploads them. Try it at [openwrapped.com](https://openwrapped.com).

## Supported sources

- Netflix: viewing history from your personal information download. When two or more profiles watched in the year,
  the wrap compares them and you can pick one profile to get its own wrap and video.
- Uber: rides and Uber Eats orders, either or both, from your data download.
- DoorDash: orders from your copy of your data.
- GitHub: no export. Type a handle to see a year of public commits, pull requests and issues.
- GitLab (gitlab.com): no export. Pick GitLab and type a username to see a year of public pushes, merge requests and issues.
- Hacker News: no export. Pick Hacker News and type a username (case-sensitive) to see a year of stories, their points,
  and comments. Its [guide](https://openwrapped.com/how-to/hacker-news/) says what a lookup sends and what the wrap reads.

Each file-based source has a guide that says how to request the export, which file to drop, and what the wrap reads
from it: [Netflix](https://openwrapped.com/how-to/netflix/), [Uber](https://openwrapped.com/how-to/uber/) and
[DoorDash](https://openwrapped.com/how-to/doordash/). Each guide, Hacker News's included, plays a clip of a sample wrap
in its title, shows the export (for Hacker News, a story's fields) as a table with the columns the wrap reads lit, and
lets you pick a card to light the columns it comes from. The "Works with" list on the home page and the FAQ's list of
services link to them.

No export yet? Under "What your wrap holds" on the home page, pick a service to see the slides and cards its wrap
holds, then press See a sample wrap. The studio plays a wrap made from sample data bundled with the site, with no file
and no network call.

The sample clips that loop on the home page, in the guides and in the FAQ have a Pause the clip control. Under reduced
motion they don't play at all; each shows its poster frame instead.

## Privacy

The app parses your files in the browser and never uploads them. A GitHub lookup sends only the handle and the year to GitHub's user, commit and issue search endpoints, and GitHub sees your IP address, as with any site that uses its API. A GitLab lookup sends only the username, the account number GitLab returns for it, and the year to gitlab.com's users API (`/api/v4/users`, then the user's events and contributed projects), with no cookies, and GitLab sees your IP address ([GitLab's privacy statement](https://about.gitlab.com/privacy/)). A Hacker News lookup sends only the username and the start and end of the year to Hacker News Search, which Algolia runs (`https://hn.algolia.com/api/v1/search_by_date`), with no cookies, and Algolia sees your IP address ([Algolia's privacy policy](https://www.algolia.com/policies/privacy)). The production build's Content Security Policy lets pages load only the site's own files and connect only to those three GitHub search paths, GitLab's users API and that one HN Search path, plus Umami Cloud's page-view endpoint when an Umami website ID is set at build time. Page-view counting skips visitors who send Do Not Track or Global Privacy Control or who opt out. Read the full policy at [openwrapped.com/privacy/](https://openwrapped.com/privacy/).

## Develop

You need Node 24 and pnpm (the version is pinned by `packageManager` in `package.json`).

```sh
pnpm install
pnpm dev        # Astro dev server
pnpm test       # Vitest, after three test builds of the site
pnpm lint       # Biome, then a check for TypeScript suppression comments
pnpm format     # apply Biome formatting and safe fixes
pnpm exec tsc   # type check
pnpm build      # type check, then build to dist/
pnpm preview    # serve dist/; the Content Security Policy is only in built pages
```

Astro builds seven static pages from `src/pages/` and one layout, `src/layouts/Base.astro`: `/`, `/faq/`, `/privacy/`, one guide per file-based source under `/how-to/`, and `/how-to/hacker-news/`. The old `/faq.html` and `/privacy.html` addresses redirect to the FAQ and privacy pages. Only the home page loads React; the other pages ship a script of about 1 kB or less. A fork served from a sub-path sets `base` in `astro.config.ts`, with a trailing slash (`/openwrapped/`). Astro's telemetry, update check and dev toolbar are off.

The build counts page views only when `VITE_UMAMI_WEBSITE_ID` is set to an Umami website ID, as in `VITE_UMAMI_WEBSITE_ID=<id> pnpm build`. CI reads it from the `VITE_UMAMI_WEBSITE_ID` repository variable, so a fork builds without analytics unless it sets its own.

## Contributing

To add a vendor, write a parser in `src/vendors/` whose `wrap()` returns `{ slides }` (Netflix also returns `profiles`, one wrap per person on a shared export; see `Vendor` in `src/domain.ts`), register it in `src/vendors/index.ts`, and add its name to the page description in `src/pages/index.astro`, which the layout in `src/layouts/Base.astro` uses for both the meta description and `og:description`. Add a fixture test like `src/vendors/doordash.test.ts`; shared fixtures live in `src/vendors/fixtures.ts`.
A vendor that reads a file also needs a guide: set its `guide` to `how-to/<source>/`, add `src/pages/how-to/<source>.astro` and a component with its test like `src/ui/HowToDoorDash.tsx`. Then list the component in `src/ui/HowTo.test.tsx`. Every source also needs a sample in `src/vendors/samples.ts`, a
seeded export or activity run through the source's own parser; See a sample wrap and the guide's pictures use it.
Render its cards, end frame and clip into `public/samples/<source>/` with `node scripts/samples.mjs` while
`pnpm dev --port 5450` runs (see Assets in [CLAUDE.md](CLAUDE.md)). A handle source in `src/vendors/handles.ts` can set `guide` the same way, as Hacker News does. `src/builtSite.test.ts` and `src/meta.test.ts` take their guide pages from `vendors` and `handleSources`, so they need no entry.
The quality bar for every change is in [CONSTRAINTS.md](CONSTRAINTS.md).
