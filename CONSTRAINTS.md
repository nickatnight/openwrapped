# Constraints

Last reviewed: 2026-12-02. History: `git log -p CONSTRAINTS.md`. How the checks work: [CLAUDE.md](CLAUDE.md).

Read this before writing code. Do not weaken it to make a change pass.

## Floor (always enforced)

- No new suppression comments: `@ts-ignore`, `@ts-nocheck`, `@ts-expect-error`, `biome-ignore`.
- No unimplemented stubs: `throw new Error('Not implemented')`, or an empty `catch {}` that swallows an error the user should see.
- No skipped (`.skip`, `.todo`) or deleted tests without a reason in the commit message.
- No network calls from app code except these five:
  - Umami Cloud page views, only when a valid `VITE_UMAMI_WEBSITE_ID` is set at build and the visitor has not opted out
    or set Do Not Track or Global Privacy Control.
  - GitHub's public REST API (`https://api.github.com`), only after the user submits a GitHub handle, sending only the
    handle and the year.
  - GitLab's public REST API (`https://gitlab.com/api/v4/users`), only after the user submits a GitLab username, sending
    only the username (or the numeric user id GitLab returns for it) and the year, with no credentials.
  - Hacker News Search, run by Algolia (`https://hn.algolia.com/api/v1/search_by_date`), only after the user submits a
    Hacker News username, sending only the username and the year's bounds, with no credentials.
  - Bluesky's public AppView (`https://public.api.bsky.app/xrpc/app.bsky.feed.getAuthorFeed`), only after the user
    submits a Bluesky handle, sending only the handle, the fixed filter and page size, and the cursor Bluesky returned,
    with no credentials.
- Never sent to GitHub, GitLab, Hacker News Search, Bluesky or analytics:
  - Dropped files, parsed data and other vendors' results never go to GitHub, GitLab, Hacker News Search or Bluesky.
  - File contents, file names, parsed data, vendor names, the GitHub handle, the GitLab username, the Hacker News
    username and the Bluesky handle never go to analytics.
- Every request to gitlab.com, hn.algolia.com and public.api.bsky.app sends no credentials (`credentials: 'omit'`),
  and the page holds no token.
- Beyond `'self'`, the build CSP's `connect-src` allows exactly these, and nothing else:
  - With a valid Umami ID:
    `connect-src https://api.github.com/search/users https://api.github.com/search/commits https://api.github.com/search/issues https://gitlab.com/api/v4/users https://gitlab.com/api/v4/users/ https://hn.algolia.com/api/v1/search_by_date https://public.api.bsky.app/xrpc/app.bsky.feed.getAuthorFeed https://gateway.umami.is/api/send`
  - Without a valid Umami ID, the same without the Umami path.
  - Paths are exact, with no trailing `/`. The one exception is the prefix `https://gitlab.com/api/v4/users/`
    (see Amendments). `src/csp.test.ts` checks that it stays the only one.
- `script-src` allows no host but `'self'`. `script-src` and `style-src` carry only `'self'` and the sha256 hashes of
  Astro's own inline code (see Amendments). No other inline `<script>`, `<style>` or `style` attribute ships.
  `src/builtSite.test.ts` checks this on a real build.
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
  `src/builtSite.test.ts` checks one fallback.
- Page JS caps, gzip as measured in [CLAUDE.md](CLAUDE.md#measuring-sizes), checked by `src/builtSite.test.ts`:
  - index page: at most 91.1 kB, Astro's inline island loader included;
  - FAQ, privacy and the five how-to guide pages (`/how-to/bluesky/`, `/how-to/doordash/`, `/how-to/hacker-news/`,
    `/how-to/netflix/`, `/how-to/uber/`): under 2 kB each, and no React.

### Accessibility

- Zero axe violations, all rules on, via `axe-core` in `pnpm test`:
  - `src/homeHydration.test.tsx`: the built index page's body as it ships, before hydration (also the no-JS state)
    and after.
  - `src/ui/App.test.tsx`: the index page before and after a drop (studio open, an error callout shown) and with a
    handle error, rendered in the client inside `Layout`.
  - `src/ui/FaqPage.test.tsx`: the FAQ page with page counting on and off.
  - `src/ui/PrivacyPage.test.tsx`: the privacy page with counting on (box ticked and unticked) and off,
    rendered as shipped: the static page, then the opt-out script (`src/optOut.ts`) run on it.
  - `src/ui/HowToBluesky.test.tsx`, `src/ui/HowToDoorDash.test.tsx`, `src/ui/HowToHackerNews.test.tsx`,
    `src/ui/HowToNetflix.test.tsx`, `src/ui/HowToUber.test.tsx`: each how-to guide inside `Layout`.
- On UI changes, check contrast in Chrome, by hand or script: every text pair AA in light and dark, on every page.
  In the same pass, check that no page scrolls sideways at 320, 340, 360, 375 and 390 px (WCAG 1.4.10 Reflow).

### Architecture

Checked by `noRestrictedImports` overrides in `biome.json` (`pnpm lint`), unless noted.

- `src/domain.ts`, `src/format.ts`, `src/errorMessage.ts`, `src/ingest/**` and `src/vendors/**` import nothing from `react`,
  `src/ui/**` or `src/video/**`.
- `src/domain.ts`, `src/format.ts`, `src/errorMessage.ts` and `src/ingest/**` also import nothing from `src/vendors/**`.
  The vendor list is passed in.
- `src/video/**` imports nothing from `src/ui/**`.
- `src/ui/**` imports `src/video/**` only as types (tests excepted). Checked by `no-static-video-in-ui.grit`.
- `src/analytics.ts` and `src/csp.ts` import nothing from `react`, `src/ui/**`, `src/video/**` or `src/vendors/**`.
- `src/pages/**` and `src/layouts/**` may import `src/ui/**` but nothing from `src/video/**`.
- The page scripts `src/count.ts` and `src/optOut.ts` import only `src/analytics.ts`.
- The studio and the file reader (`src/ingest/load.ts` with fflate) load with `import()`, so they stay out of the
  index page. `src/builtSite.test.ts` checks the studio. A failed reader chunk shows an error callout that asks for a
  reload (`src/ui/ReaderLoadFailure.test.tsx`).
- Only the home page uses a `client:*` directive: `<App client:load />`. FAQ, Privacy and the how-to guides load no
  React. `src/builtSite.test.ts` checks both, and `src/homeHydration.test.tsx` fails on any React hydration error.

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

## Measured, not yet enforced

Current numbers only; how they're measured is in [CLAUDE.md](CLAUDE.md#measuring-sizes), past values in git history.
Last measured 2026-12-02 (job 029, after merging main at c03c62a and ending the Bluesky guide on its button).

| What                                                | Size                                                                                  | Direction                                                |
| --------------------------------------------------- | ------------------------------------------------------------------------------------- | -------------------------------------------------------- |
| Index page JS (with Umami ID)                       | 85.219 kB chunks + 2.057 kB loader = 87.276 kB                                        | must not grow > 2 kB without a reason in the PR          |
| Lazy `VideoStudio` chunk                            | 68.303 kB, plus 0.7 kB `fonts`                                                        | report in the PR when it changes                         |
| Lazy `soundtrack.worker`                            | 1.493 kB                                                                              | report in the PR when it changes                         |
| Lazy `github` / `gitlab` / `hackernews` / `bluesky` | 1.690 / 1.783 / 1.681 / 2.239 kB                                                      | —                                                        |
| Lazy `load` + `browser` (fflate)                    | 0.325 + 4.192 = 4.517 kB                                                              | —                                                        |
| FAQ / privacy / each how-to page JS                 | 0.5 / 1.0 / 0.5 kB                                                                    | 2 kB cap (Tests and build)                               |
| Umami tracker (`public/umami.js`)                   | 4.5 kB, async, only when counting is on                                               | outside the 2 kB rule (owner's choice)                   |
| CSS                                                 | 5.442 kB                                                                              | report in the PR when it changes                         |
| Sample cards (`public/samples/`)                    | 10.6 + 14.7 + 12.5 + 12.0 + 13.2 = 63.0 kB WebP; the home page fetches the first four | report in the PR when they change                        |
| How-to page image (one sample card)                 | Bluesky 13.2 / DoorDash 14.7 / HN 12.0 / Netflix 12.5 / Uber 10.6 kB                  | report in the PR when it changes                         |
| Fonts (Fredoka / DM Sans / DM Mono)                 | 29.7 / 36.9 / 15.0 kB woff2                                                           | no remote fonts; another family needs a reason in the PR |
| Test count                                          | 822                                                                                   | must not fall                                            |

## Not enforced (and why)

- Coverage: measured, not enforced. CI uploads `coverage/lcov.info` to Codecov; no threshold fails CI, and a failed
  upload doesn't either. Tests are still written per new pure function.
- Performance budgets (Lighthouse): no Lighthouse run in CI yet. The JS and CSS sizes above are the proxy.
  Add a Lighthouse row when the site has a deploy to measure.

## Exceptions

| ID     | Rule | Path | Reason | Owner | Expires |
| ------ | ---- | ---- | ------ | ----- | ------- |
| (none) |      |      |        |       |         |
