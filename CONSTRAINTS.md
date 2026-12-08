# Constraints

Last reviewed: 2026-12-04. History: `git log -p CONSTRAINTS.md`. How the checks work: [AGENTS.md](AGENTS.md).

Read this before writing code. Do not weaken it to make a change pass.

## Floor (always enforced)

- No new suppression comments: `@ts-ignore`, `@ts-nocheck`, `@ts-expect-error`, `biome-ignore`.
- No unimplemented stubs: `throw new Error('Not implemented')`, or an empty `catch {}` that swallows an error the user should see.
- No skipped (`.skip`, `.todo`) or deleted tests without a reason in the commit message.
- No network calls from app code except these five:
  - Umami Cloud page views, and four named events (`sample`, `lookup`, `drop`, `save`) with no properties, only when
    a valid `VITE_UMAMI_WEBSITE_ID` is set at build and the visitor has not opted out or set Do Not Track or Global
    Privacy Control.
  - GitHub's public REST API (`https://api.github.com`), only after the user submits a GitHub handle or opens a page
    whose address holds one, sending only the handle and the year. After a rate limit it runs again by itself, at most
    twice in a row.
  - GitLab's public REST API (`https://gitlab.com/api/v4/users`), only after the user submits a GitLab username or
    opens a page whose address holds one, sending only the username (or the numeric user id GitLab returns for it) and
    the year, with no credentials.
  - Hacker News Search, run by Algolia (`https://hn.algolia.com/api/v1/search_by_date`), only after the user submits a
    Hacker News username or opens a page whose address holds one, sending only the username and the year's bounds,
    with no credentials.
  - Bluesky's public AppView (`https://public.api.bsky.app/xrpc/app.bsky.feed.getAuthorFeed`), only after the user
    submits a Bluesky handle or opens a page whose address holds one, sending only the handle, the fixed filter, the
    fixed number of posts per reply, and the cursor Bluesky returned, with no credentials.
- Never sent to GitHub, GitLab, Hacker News Search, Bluesky or analytics:
  - Dropped files, parsed data and other vendors' results never go to GitHub, GitLab, Hacker News Search or Bluesky.
  - File contents, file names, parsed data, vendor names, the GitHub handle, the GitLab username, the Hacker News
    username and the Bluesky handle never go to analytics.
- Every request to gitlab.com, hn.algolia.com and public.api.bsky.app sends no credentials (`credentials: 'omit'`), and
  the page holds no token.
- Beyond `'self'`, the build CSP's `connect-src` allows exactly these, and nothing else:
  - With a valid Umami ID:
    `connect-src https://api.github.com/search/users https://api.github.com/search/commits https://api.github.com/search/issues https://gitlab.com/api/v4/users https://gitlab.com/api/v4/users/ https://hn.algolia.com/api/v1/search_by_date https://public.api.bsky.app/xrpc/app.bsky.feed.getAuthorFeed https://gateway.umami.is/api/send`
  - Without a valid Umami ID, the same without the Umami path.
  - Paths are exact, with no trailing `/`. The one exception is the prefix `https://gitlab.com/api/v4/users/`
    (see Amendments). `src/lib/csp.test.ts` checks that it stays the only one.
- `script-src` allows no host but `'self'`. `script-src` and `style-src` carry only `'self'` and the sha256 hashes of
  Astro's own inline code (see Amendments). No other inline `<script>`, `<style>` or `style` attribute ships.
  `tests/builtSite.test.ts` checks this on a real build.
- Privacy is the product.
- No secrets in source.
- This file does not get weakened to make a change pass.

## Enforced with numbers

| Dimension      | Checked by                      | Runs at                              |
| -------------- | ------------------------------- | ------------------------------------ |
| Types          | `pnpm exec tsc`                 | every commit                         |
| Lint           | `pnpm lint`                     | every commit                         |
| Format         | `pnpm lint`                     | every commit                         |
| Tests          | `pnpm test`                     | every commit                         |
| Build          | `pnpm build`                    | every commit                         |
| Accessibility  | `pnpm test`; contrast in Chrome | every commit; contrast on UI changes |
| Architecture   | `pnpm lint`                     | every commit                         |
| Trust boundary | review                          | review                               |

### Types

- Zero errors with `strict` and `noUncheckedIndexedAccess`.
- `.astro` files stay thin (props and components only, logic in `.ts`/`.tsx`), because `tsc` does not check them.

### Lint and format

- Zero errors and zero warnings: `biome check --error-on-warnings` with the Biome `recommended` rules, config in `biome.json`.
  CSS exceptions and accepted lint losses are under Amendments.
- The 27 rules `biome.json` sets to `"error"` in `linter.rules` stay at `"error"`. Lowering or removing one is weakening this file.
- `noUnusedVariables` and `noUnusedFunctionParameters` keep `ignoreRestSiblings: false`.
- `pnpm lint` fails on `@ts-ignore`, `@ts-nocheck` or `@ts-expect-error`, in any letter case, in any tracked TS file.
- Biome formatter style from `biome.json` on every file Biome handles. `pnpm format` fixes formatting and import order.

### Tests and build

- `pnpm test`: all pass. `pnpm build` (`tsc && astro build`): succeeds.
- Every build environment targets Vite's default, `baseline-widely-available`, not Astro's `esnext`.
  `tests/builtSite.test.ts` checks one fallback.
- Page JS caps, gzip as measured in [AGENTS.md](AGENTS.md#measuring-sizes), checked by `tests/builtSite.test.ts`:
  - index page: at most 82.0 kB, Astro's inline island loader included;
  - FAQ, privacy and the seven how-to guide pages (`/how-to/bluesky/`, `/how-to/doordash/`, `/how-to/eventbrite/`,
    `/how-to/hacker-news/`, `/how-to/lyft/`, `/how-to/netflix/`, `/how-to/uber/`): under 2 kB each, and no React.

### Accessibility

- Zero axe violations, all rules on, via `axe-core` in `pnpm test`:
  - `tests/homeHydration.test.tsx`: the built index page's body as it ships, before hydration (also the no-JS state)
    and after.
  - `src/components/home/App.test.tsx`: the index page before and after a drop (studio open, an error callout shown)
    and with a handle error, rendered in the client inside `Layout`.
  - `src/components/faq/FaqPage.test.tsx`: the FAQ page with page counting on and off.
  - `src/components/privacy/PrivacyPage.test.tsx`: the privacy page with counting on (box ticked and unticked) and off,
    rendered as shipped: the static page, then the opt-out script (`src/scripts/optOut.ts`) run on it.
  - `HowToBluesky.test.tsx`, `HowToDoorDash.test.tsx`, `HowToEventbrite.test.tsx`, `HowToHackerNews.test.tsx`,
    `HowToLyft.test.tsx`, `HowToNetflix.test.tsx` and `HowToUber.test.tsx` in `src/components/guides/`: each how-to
    guide inside `Layout`.
- On UI changes, check contrast in Chrome, by hand or script: every text pair AA, on every page (the site is light only).
  In the same pass, check that no page scrolls sideways at 320, 340, 360, 375 and 390 px (WCAG 1.4.10 Reflow).

### Architecture

Checked by `noRestrictedImports` overrides in `biome.json` (`pnpm lint`), unless noted.

- `src/types/**`, `src/lib/year.ts`, `src/lib/format.ts`, `src/lib/errorMessage.ts`, `src/lib/ingest/**` and
  `src/lib/vendors/**` import nothing from `react`, `src/components/**`, `src/layouts/**` or `src/lib/video/**`.
- `src/types/**`, `src/lib/year.ts`, `src/lib/format.ts`, `src/lib/errorMessage.ts` and `src/lib/ingest/**` also import
  nothing from `src/lib/vendors/**`. The vendor list is passed in.
- `src/lib/video/**` imports nothing from `react`, `src/components/**` or `src/layouts/**`.
- `src/components/studio/**` imports nothing from other `src/components/**` or from `src/layouts/**`.
- `src/components/**` and `src/layouts/**` import `src/lib/video/**` and `src/components/studio/**` only as types (tests
  and the studio itself excepted). Checked by `no-static-video-in-ui.grit`.
- `src/lib/analytics.ts` and `src/lib/csp.ts` import nothing from `react`, `src/components/**`, `src/layouts/**`,
  `src/lib/video/**` or `src/lib/vendors/**`.
- `src/pages/**` and `src/layouts/**` may import `src/components/**` but nothing from `src/lib/video/**` or
  `src/components/studio/**`.
- The page scripts `src/scripts/count.ts`, `src/scripts/optOut.ts` and `src/scripts/pause.ts` import only
  `src/lib/analytics.ts`.
- The studio, the file reader (`src/lib/ingest/load.ts` with fflate) and the file parsers (`src/lib/vendors/parsers.ts`
  with PapaParse) load with `import()`, so they stay out of the index page. `tests/builtSite.test.ts` checks the studio
  and `parsers`. The five parsers share the one `parsers` chunk, so a drop's requests don't tell the host which service
  the file came from. `tests/builtSite.test.ts` fails if a built chunk is named for a file vendor. A failed reader or
  parser chunk shows an error callout that asks for a reload (`src/components/home/ReaderLoadFailure.test.tsx`,
  `src/components/home/ParserLoadFailure.test.tsx`).
- Only the home page uses a `client:*` directive: `<App client:load />`. FAQ, Privacy and the how-to guides load no
  React. `tests/builtSite.test.ts` checks both, and `tests/homeHydration.test.tsx` fails on any React hydration error.

### Trust boundary

- Data parsed from user files is shape-checked or guarded before use. No `!` or `as T` on it without a guard. Checked in review.

### CI

- `.github/workflows/ci.yml` runs `pnpm exec tsc`, `pnpm lint`, `pnpm test --coverage` and `pnpm build` on every pull
  request and on `main`, after `pnpm install --frozen-lockfile` on Node 24.
- A run on `main` deploys only when all four commands pass.
- The Chrome contrast checks stay manual.

## Amendments

- Job 010, approved 2026-12-01:
  - The React Compiler lint rules from `eslint-plugin-react-hooks` 7 `recommended` are gone; Biome has no equivalent.
    The rules of hooks and exhaustive deps stay, as `useHookAtTopLevel` and `useExhaustiveDependencies`.
  - `complexity/noImportantStyles` and `style/noDescendingSpecificity` are off for CSS files only. The reduced-motion
    block needs `!important`, and the specificity rule would force unrelated `.fan` and `.slides` rules to interleave.
  - Three forms typescript-eslint `recommended` flagged now pass, because Biome has no rule or option for them:
    an unused `_`-prefixed local, an unused `_`-prefixed parameter, and an empty interface that only extends another type.
- Job 021, approved 2026-12-01: `script-src` and `style-src` may carry the sha256 hashes Astro generates for its own
  inline island loader, `client:*` scripts and island style (`astro-island,astro-slot,astro-static-slot{display:contents}`).
- Job 024, approved 2026-12-01: `connect-src` adds `https://gitlab.com/api/v4/users` and the prefix
  `https://gitlab.com/api/v4/users/`, because GitLab puts the user id mid-path. With no credentials sent, the write
  endpoints under the prefix can't act for anyone.
- Job 027, approved 2026-12-02: `connect-src` adds `https://hn.algolia.com/api/v1/search_by_date`, exact.
- Job 029, approved 2026-12-02: `connect-src` adds `https://public.api.bsky.app/xrpc/app.bsky.feed.getAuthorFeed`, exact.
- Job 043, approved 2026-12-03: besides page views, Umami Cloud gets four named events (`sample`, `lookup`, `drop`,
  `save`) with no properties, under the same conditions as page views. The "never sent to analytics" list is unchanged.
- Job 044, approved 2026-12-04:
  - The index page JS cap rises from 91.1 kB to 92.0 kB. Pasted profile links, the shareable link, the rate-limit
    countdown and the lookup progress line all run in the home page's island.
  - A lookup also runs when a page opens with a handle in its address (`?github=`, `?gitlab=`, `?hackernews=`,
    `?bluesky=`), and a rate-limited GitHub lookup runs again by itself, at most twice in a row. What each lookup sends
    is unchanged.

## Measured, not yet enforced

Current numbers only; how they're measured is in [AGENTS.md](AGENTS.md#measuring-sizes), past values in git history.
Last measured 2026-12-07, by job:

- 050: the index page JS, the test count, the CSS, the `parsers` and `samples` chunks, and the FAQ and how-to page
  media.
- 048: the `github` chunk.
- 047: the `stats` chunk.
- 044: the VideoStudio chunk.
- 029: the `bluesky` chunk.
- 043: the FAQ / privacy / how-to page JS and the home page media.
- 040: the `gitlab` and `hackernews` chunks.
- 037: the `load` chunk and the privacy page media.
- 026: every other row.

| What                                    | Size                                            | Direction                                                |
| --------------------------------------- | ----------------------------------------------- | -------------------------------------------------------- |
| Index page JS (with Umami ID)           | 79.748 kB chunks + 2.057 kB loader = 81.805 kB  | must not grow > 2 kB without a reason in the PR          |
| Lazy `VideoStudio` chunk                | 68.781 kB, plus 0.7 kB `fonts`                  | report in the PR when it changes                         |
| Lazy `soundtrack.worker`                | 1.493 kB                                        | report in the PR when it changes                         |
| Lazy `github` / `gitlab` / `hackernews` | 2.050 / 1.828 / 1.722 kB                        | —                                                        |
| Lazy `bluesky`                          | 2.293 kB                                        | —                                                        |
| Lazy `load` + `browser` (fflate)        | 0.349 + 4.192 = 4.541 kB                        | —                                                        |
| Lazy `parsers` (with PapaParse)         | 10.010 kB                                       | report in the PR when it changes                         |
| Lazy `stats`                            | 1.061 kB, and handle lookups load it too        | —                                                        |
| Lazy `samples` (See a sample wrap)      | 3.218 kB                                        | report in the PR when it changes                         |
| FAQ / privacy / each how-to page JS     | 0.9 / 1.4 / 0.9 kB                              | 2 kB cap (Tests and build)                               |
| Umami tracker (`public/umami.js`)       | 4.5 kB, async, only when counting is on         | outside the 2 kB rule (owner's choice)                   |
| CSS                                     | 8.739 kB                                        | report in the PR when it changes                         |
| FAQ / privacy page media                | 252.1 / 144.3 kB, of which the clip 99.0 kB     | report in the PR when it changes                         |
| How-to media (4 cards, end, clip)       | 167.6–183.8 kB a guide, of which clip 89.7–99.4 | report in the PR; each clip < 100 kB (built-site test)   |
| Home page media (cards, no clip)        | 131.5 kB                                        | report in the PR when it changes                         |
| Fonts (Fredoka / DM Sans / DM Mono)     | 29.7 / 36.9 / 15.0 kB woff2                     | no remote fonts; another family needs a reason in the PR |
| Test count                              | 1259                                            | must not fall                                            |

## Not enforced (and why)

- Coverage: measured, not enforced. CI uploads `coverage/lcov.info` to Codecov; no threshold fails CI, and a failed
  upload doesn't either. Tests are still written per new pure function. `vitest.config.ts` leaves the route pages
  (`src/pages/**`) out of coverage. Only `astro build` renders them, and Vitest's v8 coverage doesn't instrument that
  build. `tests/builtSite.test.ts` and `tests/meta.test.ts` check them on the real build instead.
- Performance budgets (Lighthouse): no Lighthouse run in CI yet. The JS and CSS sizes above are the proxy.
  Add a Lighthouse row when the site has a deploy to measure.

## Exceptions

| ID     | Rule | Path | Reason | Owner | Expires |
| ------ | ---- | ---- | ------ | ----- | ------- |
| (none) |      |      |        |       |         |
