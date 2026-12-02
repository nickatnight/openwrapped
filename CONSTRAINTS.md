# Constraints

Last reviewed: 2026-12-02. History: `git log -p CONSTRAINTS.md`.

Read this before writing code. Do not weaken it to make a change pass.

## Floor (always enforced)

- No new suppression comments: `@ts-ignore`, `@ts-nocheck`, `@ts-expect-error`, `biome-ignore`.
- No unimplemented stubs: `throw new Error('Not implemented')`, or an empty `catch {}` that swallows an error the user should see.
- No skipped (`.skip`, `.todo`) or deleted tests without a reason in the commit message.
- No network calls from app code except these four:
  - Umami Cloud page views, only when a valid `VITE_UMAMI_WEBSITE_ID` is set at build and the visitor has not opted out
    or set Do Not Track or Global Privacy Control.
  - GitHub's public REST API (`https://api.github.com`), only after the user submits a GitHub handle, sending only the
    handle and the year.
  - GitLab's public REST API (`https://gitlab.com/api/v4/users`), only after the user submits a GitLab username, sending
    only the username (or the numeric user id GitLab returns for it) and the year, with no credentials.
  - Hacker News Search, run by Algolia (`https://hn.algolia.com/api/v1/search_by_date`), only after the user submits a
    Hacker News username, sending only the username and the year's bounds, with no credentials.
- Never sent to GitHub, GitLab, Hacker News Search or analytics:
  - Dropped files, parsed data and other vendors' results never go to GitHub, GitLab or Hacker News Search.
  - File contents, file names, parsed data, vendor names, the GitHub handle, the GitLab username and the Hacker News
    username never go to analytics.
- Beyond `'self'`, the build CSP allows only the three read-only GitHub API paths a lookup uses, GitLab's users path and
  the one prefix under it, the one Hacker News Search path (see Amendments), and the Umami Cloud endpoint:
  - With a valid Umami ID:
    `connect-src https://api.github.com/search/users https://api.github.com/search/commits https://api.github.com/search/issues https://gitlab.com/api/v4/users https://gitlab.com/api/v4/users/ https://hn.algolia.com/api/v1/search_by_date https://gateway.umami.is/api/send`
  - Without a valid Umami ID, only the GitHub, GitLab and Hacker News Search paths:
    `connect-src https://api.github.com/search/users https://api.github.com/search/commits https://api.github.com/search/issues https://gitlab.com/api/v4/users https://gitlab.com/api/v4/users/ https://hn.algolia.com/api/v1/search_by_date`
  - Paths are exact, with no trailing `/`, because a source ending in `/` matches every path under it.
    The one exception is the prefix `https://gitlab.com/api/v4/users/`, because GitLab puts the user id mid-path.
    `src/csp.test.ts` checks that it stays the only one.
  - GitHub defines only GET on the three paths, so code on the page can't post to GitHub's write endpoints.
  - GitLab's write endpoints under the prefix need a signed-in token or session. Every request to gitlab.com sends
    no credentials (`credentials: 'omit'`) and the page holds no token, so they can't act for anyone.
  - The Hacker News Search path is a read-only search endpoint that needs no key. Every request to it sends no
    credentials (`credentials: 'omit'`).
  - The Umami path is the one endpoint the tracker posts to.
  - The tracker is vendored, so `script-src` allows no host but `'self'`. Its `data-domains` limits counting to openwrapped.com.
  - The CSP is a `<meta>` that Astro writes from `security.csp` in `astro.config.ts`, which passes it every directive
    `cspFor()` in `src/csp.ts` returns. Astro writes it in every `astro build`, whatever `NODE_ENV` is, and never in dev
    (it needs a websocket for hot reload).
  - Astro adds `script-src 'self'` and `style-src 'self'`, each with sha256 hashes of Astro's own inline code: the island
    loader and its `client:*` directive scripts, and the island style rule (see Amendments). No other inline `<script>`,
    `<style>` or `style` attribute ships: `astro.config.ts` turns off stylesheet and script inlining.
    `src/builtSite.test.ts` checks on a real build that the other directives equal `cspFor()` and that every inline
    script and style has its hash in the policy.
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

### Lint

- Zero errors and zero warnings: `biome check --error-on-warnings` with the Biome `recommended` rules, config in `biome.json`.
  CSS exceptions and accepted lint losses are under Amendments.
- The 27 rules `biome.json` sets to `"error"` in `linter.rules` stay at `"error"`. Lowering or removing one is weakening this file.
  - They replace the old ESLint rules (typescript-eslint `recommended`, react-hooks `rules-of-hooks` and `exhaustive-deps`).
  - They are explicit because Biome ships some at info level, which `--error-on-warnings` does not fail,
    and a Biome upgrade could move others there. `biome.json` is the list.
- `noUnusedVariables` and `noUnusedFunctionParameters` set `ignoreRestSiblings: false`, so an unused binding next to a `...rest` fails, as under typescript-eslint.
- After Biome, `pnpm lint` runs a `git grep` that fails on `@ts-ignore`, `@ts-nocheck` or `@ts-expect-error`, in any letter case,
  in any `.ts`, `.tsx`, `.mts` or `.cts` file git doesn't ignore.
  Biome's `noTsIgnore` covers only `@ts-ignore`, so nothing else catches `@ts-nocheck` or `@ts-expect-error`.
- Biome `organizeImports` groups and sorts imports: node, then `react`/`react-dom`, then packages, then paths.
  `pnpm format` fixes the order.

### Format

- Biome formatter style from `biome.json` on every file Biome handles. Checked by `pnpm lint`, fixed by `pnpm format`.
- Excluded: git-ignored files (`.gitignore`, and `.git/info/exclude`, which keeps `.emgee/` out), `public/umami.js` and `pnpm-lock.yaml`.
- HTML is not formatted, because Biome's HTML formatter is experimental. That includes the markup of `.astro` files.
- `html.experimentalFullSupportEnabled` is on, so Biome lints `.astro` frontmatter knowing what the template uses
  (without it, every import a template uses reads as unused). It changes no rule level.
- `tsc` does not check `.astro` files (no `@astrojs/check`, Gate 1 decision D), so they stay thin:
  props and components only, with logic in `.ts`/`.tsx`.

### Tests and build

- `pnpm test`: all pass. `pnpm build` (`tsc && astro build`): succeeds.
- Every build environment targets Vite's default, `baseline-widely-available`, not Astro's `esnext`, so CSS keeps
  its prefixes and fallbacks (`astro.config.ts`). `src/builtSite.test.ts` checks one fallback.
- `pnpm test` first runs three real `astro build`s into a temp dir (Vitest global setup `src/builtSite.setup.ts`),
  with and without an Umami ID and under `NODE_ENV=test`, for the tests that read the built pages.
- Page JS caps, gzip as defined under "Measured, not yet enforced", checked by `src/builtSite.test.ts`:
  - index page: at most 91.1 kB, Astro's inline island loader included (the cap job 021's spec set);
  - FAQ, privacy and the four how-to guide pages (`/how-to/doordash/`, `/how-to/hacker-news/`, `/how-to/netflix/`,
    `/how-to/uber/`): under 2 kB each, and no React.

### Accessibility

- Zero axe violations, all rules on, via `axe-core` in `pnpm test`:
  - `src/homeHydration.test.tsx`: the built index page's body as it ships, before hydration (also the no-JS state)
    and after.
  - `src/ui/App.test.tsx`: the index page before and after a drop (studio open, an error callout shown) and with a
    handle error, rendered in the client inside `Layout`.
  - `src/ui/FaqPage.test.tsx`: the FAQ page with page counting on and off.
  - `src/ui/PrivacyPage.test.tsx`: the privacy page with counting on (box ticked and unticked) and off,
    rendered as shipped: the static page, then the opt-out script (`src/optOut.ts`) run on it.
  - `src/ui/HowToDoorDash.test.tsx`, `src/ui/HowToHackerNews.test.tsx`, `src/ui/HowToNetflix.test.tsx`,
    `src/ui/HowToUber.test.tsx`: each how-to guide inside `Layout`.
- jsdom has no layout, so on UI changes check contrast in Chrome, by hand or script: every text pair AA in light and dark, on every page.
  In the same pass, check that no page scrolls sideways at 320, 340, 360, 375 and 390 px (WCAG 1.4.10 Reflow).

### Architecture

Checked by `noRestrictedImports` overrides in `biome.json` (`pnpm lint`).

- `src/domain.ts`, `src/format.ts`, `src/errorMessage.ts`, `src/ingest/**` and `src/vendors/**` import nothing from `react`,
  `src/ui/**` or `src/video/**`.
- `src/domain.ts`, `src/format.ts`, `src/errorMessage.ts` and `src/ingest/**` also import nothing from `src/vendors/**`.
  The vendor list is passed in.
- `src/video/**` imports nothing from `src/ui/**`.
- `src/ui/**` imports `src/video/**` only as types (`import type`/`export type`; tests excepted).
  The GritQL plugin `no-static-video-in-ui.grit` checks this, because `noRestrictedImports` also flags type-only imports.
- The studio loads with `import()`, so it stays out of the index page. `src/builtSite.test.ts` checks this on the build.
- The file reader (`src/ingest/load.ts`, with fflate's unzip code) loads with `import()` on the first drop, so it
  stays out of the index page too. If its chunk fails to load, the drop shows an error callout that asks for a reload
  (`src/ui/ReaderLoadFailure.test.tsx`).
- `src/analytics.ts` and `src/csp.ts` import nothing from `react`, `src/ui/**`, `src/video/**` or `src/vendors/**`.
- `src/pages/**` and `src/layouts/**` may import `src/ui/**` but nothing from `src/video/**`.
  They render at build time; the studio stays behind `import()` in `src/ui`.
- The page scripts `src/count.ts` and `src/optOut.ts` import only `src/analytics.ts`, so FAQ, Privacy and the how-to
  guides stay small.
- Only the home page uses a `client:*` directive: `<App client:load />`, rendered at build time and hydrated.
  FAQ, Privacy and the how-to guides load no React. `src/builtSite.test.ts` checks both, and
  `src/homeHydration.test.tsx` hydrates the built home page and fails on any React error.
- Why a lint rule: dependency direction (UI → video → domain/ingest, never back) is the SOLID property this repo most needs,
  and Biome already ships `noRestrictedImports`, so it costs no new tool.

### Trust boundary

- Data parsed from user files is shape-checked or guarded before use. No `!` or `as T` on it without a guard. Checked in review.

### CI

- `.github/workflows/ci.yml` runs `pnpm exec tsc`, `pnpm lint`, `pnpm test` and `pnpm build` on every pull request and on `main`,
  after `pnpm install --frozen-lockfile` on Node 24.
- Tests run as `pnpm test --coverage`, then the report uploads to Codecov.
- Runs on `main` are serialized: one running, at most one pending, and a newer run replaces the pending one,
  so the newest commit is always checked.
- A run on `main` deploys only when all four commands pass.
- The Chrome contrast checks stay manual.

## Amendments

All approved by the user on 2026-12-01 in job 010.

- Gate 1 decision 1a: the React Compiler lint rules that `eslint-plugin-react-hooks` 7 turned on in `recommended` are gone
  (purity, refs, set-state-in-effect, set-state-in-render, immutability, static-components, preserve-manual-memoization,
  globals, use-memo and others). Biome has no equivalent. The rules of hooks and exhaustive deps stay,
  as `useHookAtTopLevel` and `useExhaustiveDependencies`.
- Rework 1 decision 1a: `complexity/noImportantStyles` and `style/noDescendingSpecificity` are off for CSS files only.
  The reduced-motion block needs `!important` to beat component animations, and the specificity rule would force
  the unrelated `.fan` and `.slides` rules to interleave. ESLint never linted CSS, so nothing is lost.
- Rework 2 decision 2a: three forms typescript-eslint `recommended` flagged now pass, because Biome 2.6.9 has no rule
  or option for them: an unused local with a leading `_` (`const _a = 1`), an unused parameter with a leading `_`
  (`(a, _b) => a`), and an empty interface that only extends another type (`interface I extends K {}`).
  Biome skips `_`-prefixed bindings by design, and `noEmptyInterface` allows an empty interface with an `extends` clause.
  `tsc` does not catch them either, because `noUnusedLocals` and `noUnusedParameters` are off.

- Rework 1 (job 021), approved by the owner on 2026-12-01: `script-src` may carry Astro-generated sha256 hashes for
  Astro's own inline scripts, in addition to `'self'`. Everything else in the policy stays as `cspFor()` defines it,
  including `connect-src` exactly as listed above. `style-src` may likewise carry the sha256 hashes Astro generates for
  its own inline island style (`astro-island,astro-slot,astro-static-slot{display:contents}`), besides `'self'`.

- Job 024, approved by the owner on 2026-12-01: `connect-src` adds `https://gitlab.com/api/v4/users`
  (user lookup) and the prefix `https://gitlab.com/api/v4/users/` (a user's events and contributed projects), the one
  prefix in the policy, because GitLab puts the user id mid-path. Requests to gitlab.com send no credentials
  (`credentials: 'omit'`), so the write endpoints under the prefix can't act for anyone.

- Job 027, approved by the owner on 2026-12-02: `connect-src` adds `https://hn.algolia.com/api/v1/search_by_date`, the
  one Hacker News Search (Algolia) path a Hacker News lookup uses, exact. Requests send only the username and the
  year's bounds, with no credentials.

## Measured, not yet enforced

Sizes are gzip at zlib's default level, one file at a time, summed over each page's module scripts, its islands'
component and renderer modules, their static imports, and its inline scripts. The walk is in `src/modulePreload.ts`, which also gives each page a `modulepreload`
for every chunk it imports.

Measured 2026-12-01 in job 021. On the same files, Vite's build report said 89.1 kB for the index page
where this method says 88.3 kB; Astro prints no gzip sizes.
Measured again 2026-12-02 in job 024, for the index page JS, the lazy lookup chunks, CSS and the test count.
The index page JS, CSS and test count were measured again on 2026-12-02, after job 023 was merged with main (jobs 022
and 024), and again on 2026-12-02 in job 025, after its round 1 review fixes and after its rework moved the file
reader behind `import()` and parsed a Netflix export once per drop. Job 027 measured them again on 2026-12-02, after
adding Hacker News, and again after its round 1 review fixes.
Job 028 (2026-12-02) measured only the `VideoStudio` chunk and the test count, after merging main with job 027.

- JS, on the build with an Umami ID (the one `src/builtSite.test.ts` checks against the cap): 85.021 kB across the
  index page's chunks, plus 2.057 kB of Astro's inline island loader in the HTML: 87.078 kB in all, 4.022 kB under
  the 91.1 kB cap. Job 027 added 0.167 kB to main's 86.911 kB: the Hacker News handle source (its parser, picker
  entry and guide link), the works-with pills that link a handle source's guide, and the new home page note;
  0.018 kB of that is round 1's linked-pills-first order and the VideoStudio chunk's new hash.
  The fetcher itself is lazy (below). Job 025's rework took off 4.202 kB by loading the file reader and fflate on the first drop
  (see the lazy chunks below), then added 0.021 kB to parse a Netflix export once per drop, not twice: one
  `wrap()` call returns the slides and the per-profile wraps together. The polish pass took 0.007 kB off: 0.001 kB
  through the VideoStudio chunk's new hash, and 0.006 kB by adding both comparison slides in one `splice`. Before that, job 025's Netflix profiles added 0.421 kB to main's 88.621 kB: 0.131 kB
  for the per-profile wraps, 0.148 kB for the two comparison slides, and 0.141 kB for the profile picker and its
  wiring, 0.010 kB of that from the polish pass's clearer names and its spelled-out two-or-more rule, and 0.001 kB
  for the VideoStudio chunk's new hash in the index page's import (round 1 changed the renderer).
  Main before job 023 measured 88.721 + 2.057 kB on the same build; job 023's guide links in place of
  the export cards took off 0.100 kB. The build without an ID is 0.012 kB smaller on both (job 027's measure; it was 0.008 kB for job 023). Job 021 measured 91.0 kB, 68.7 kB of it React, React DOM and
  Astro's React renderer. Job 024 moved the GitHub fetcher behind `import()`, beside the new GitLab one, and the
  index page came out 0.2 kB smaller. Job 022's image hero cards took off another 0.018 kB. Before Astro it was 88.3 kB, when the header, footer
  and page counting also ran in React. The `client:load` island costs 3.7 kB over mounting the app from a bundled script
  (87.3 kB): the inline loader, and 1.7 kB of chunks for the renderer and React split across more files. In return the
  app's HTML is rendered at build time and hydrated. The 91.1 kB cap is under "Tests and build".
  - Lazy, behind `React.lazy`: the `VideoStudio` chunk (renderer, encoder, mediabunny), 67.647 kB (job 025's
    download name rule, end card heading fit and playhead reset, and its import of the `browser` chunk once the
    file reader moved out of the index page; job 027's round 1 added 0.080 kB to wrap a stat's detail onto two
    lines; job 028's openwrapped.com pill on every scene but the outro added 0.054 kB to main's 67.593 kB, both
    builds measured side by side), and a 0.7 kB `fonts` chunk fetched beside it.
    Both load only after a drop or a lookup.
  - Lazy, behind `import()` in `src/vendors/handles.ts`: the `github` (1.689 kB), `gitlab` (1.783 kB) and
    `hackernews` (1.676 kB, job 027) lookup chunks. Each loads on the first lookup for its source.
  - Lazy, behind `import()` in `src/ui/useWraps.ts` (job 025): the `load` chunk (the file reader, 0.325 kB) and the
    `browser` chunk it imports (fflate, 4.192 kB), 4.517 kB in all, fetched on the first drop. The `VideoStudio`
    chunk imports the same `browser` chunk, so a lookup with no drop fetches it with the studio.
  - FAQ page 0.5 kB (the page-count script), privacy page 1.0 kB (page count plus opt-out). Both were about 71 kB with React.
    Each how-to guide (DoorDash, Hacker News, Netflix, Uber) is 0.5 kB, the page-count script only (job 023;
    Hacker News's from job 027).
    Their 2 kB cap is under "Tests and build".
  - The vendored Umami tracker (`public/umami.js`, 4.5 kB) loads async when counting is on.
    The owner chose analytics, so it is outside the 2 kB rule.
  - Direction: must not grow by more than 2 kB without a reason in the PR.
    Report the lazy `VideoStudio` chunk in the PR when it changes.
- CSS: 4.927 kB (candy tokens, large radii, the DM Sans and DM Mono `@font-face` rules, the handle form and its
  GitHub/GitLab/Hacker News source picker, the Netflix profile picker, the stitched corner ribbon). Job 027 added
  0.025 kB to keep each source picker option on one line, with tighter padding under 400 px so three fit at 320 px,
  and to let the options wrap onto a second row at larger text sizes.
  Job 025's profile picker
  added 0.084 kB, sharing the source picker's option rules, with its own ink-mixed hover. Job 023 added 0.104 kB to main's 4.714 kB: linked
  works-with pills with an arrow, subheadings and ordered lists in the guide pages, wrapping file paths and file names,
  underlined guide links in step 1, less the export cards' rules.
  The pre-Astro build's was 4.71 kB by this method. Job 021 added one `@media (scripting: none)` block, which hides
  the opt-out without JS, for 4.76 kB. Job 024's source picker and its forced-colors rules added 0.19 kB.
  Job 022 cut it by 0.237 kB, by deleting the HTML-card rules of the hero fan and the `.slide` look.
  Direction: report in the PR when it changes.
- Hero sample cards (job 022): three 432x768 WebP frames from the video renderer in `public/samples/`,
  8.6, 12.0 and 9.5 kB, 30.2 kB in all, fetched by the home page only. They replaced HTML cards, and the index
  page's JS did not grow (it fell by 0.018 kB; the JS line above has the total). They are pictures, so their DM Mono
  labels download no font. Remake them after a card design change, with the steps in the commit that added them.
  Direction: report in the PR when they change.
- Fonts: three self-hosted families, `font-display: swap`, latin downloads. Every page preloads the latin Fredoka
  and DM Sans files, because its text is static HTML and would otherwise paint in the fallback and shift on swap.
  - Fredoka: display, variable, 29.7 kB woff2.
  - DM Sans: body and small video text, variable, 36.9 kB.
  - DM Mono: video scene labels, weight 500 only, 15.0 kB. Every page carries its `@font-face` rule for the canvas,
    but the file downloads only when the video studio draws or exports, never for the home page's sample cards.
  - Direction: no remote fonts (CSP). Another family needs a reason in the PR.
- Test count: 644 (job 028 added 9 to main's 635: the footer on each card, its colour under the wipe, and its
  band kept clear, each in three formats). Before that, 635 (job 027 added 102 to main's 533). Before that, 533 (job 025 added 25 to main's 508). Job 025's polish dropped a test that guarded a parse cache,
  when `wrap()` started returning the profiles and the cache went away, and added one for the playhead. Before that, 508 (job 023 merged with main; main had 423).
  Job 023 deleted names.test.ts once vendorNames and
  sourceNames became the registry's and the handle sources' own names, so its tests could no longer fail.
  Direction: must not fall.

## Not enforced (and why)

- Coverage: measured, not enforced. CI runs `pnpm test --coverage` (`@vitest/coverage-v8`, every file under `src/` except tests)
  and uploads `coverage/lcov.info` to Codecov on every pull request and on `main`.
  No threshold fails CI, and a failed upload doesn't either. Tests are still written per new pure function (see spec).
- Performance budgets (Lighthouse): no Lighthouse run in CI yet. The JS and CSS sizes above are the proxy.
  Add a Lighthouse row when the site has a deploy to measure.

## Exceptions

| ID     | Rule | Path | Reason | Owner | Expires |
| ------ | ---- | ---- | ------ | ----- | ------- |
| (none) |      |      |        |       |         |
