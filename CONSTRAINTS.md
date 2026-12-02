# Constraints

Last reviewed: 2026-12-01. History: `git log -p CONSTRAINTS.md`.

Read this before writing code. Do not weaken it to make a change pass.

## Floor (always enforced)

- No new suppression comments: `@ts-ignore`, `@ts-nocheck`, `@ts-expect-error`, `biome-ignore`.
- No unimplemented stubs: `throw new Error('Not implemented')`, or an empty `catch {}` that swallows an error the user should see.
- No skipped (`.skip`, `.todo`) or deleted tests without a reason in the commit message.
- No network calls from app code except these two:
  - Umami Cloud page views, only when a valid `VITE_UMAMI_WEBSITE_ID` is set at build and the visitor has not opted out
    or set Do Not Track or Global Privacy Control.
  - GitHub's public REST API (`https://api.github.com`), only after the user submits a GitHub handle, sending only the
    handle and the year.
- Never sent to GitHub or analytics:
  - Dropped files, parsed data and other vendors' results never go to GitHub.
  - File contents, file names, parsed data, vendor names and the GitHub handle never go to analytics.
- Beyond `'self'`, the build CSP allows only the three read-only GitHub API paths a lookup uses and the Umami Cloud endpoint:
  - With a valid Umami ID:
    `connect-src https://api.github.com/search/users https://api.github.com/search/commits https://api.github.com/search/issues https://gateway.umami.is/api/send`
  - Without a valid Umami ID, only the three GitHub paths:
    `connect-src https://api.github.com/search/users https://api.github.com/search/commits https://api.github.com/search/issues`
  - Paths are exact, with no trailing `/`, because a source ending in `/` matches every path under it.
  - GitHub defines only GET on the three paths, so code on the page can't post to GitHub's write endpoints.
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
  its prefixes and fallbacks (`astro.config.ts`). `src/builtSite.test.ts` checks one prefix.
- `pnpm test` first runs three real `astro build`s into a temp dir (Vitest global setup `src/builtSite.setup.ts`),
  with and without an Umami ID and under `NODE_ENV=test`, for the tests that read the built pages.
- Page JS caps, gzip as defined under "Measured, not yet enforced", checked by `src/builtSite.test.ts`:
  - index page: at most 91.1 kB, Astro's inline island loader included (the cap job 021's spec set);
  - FAQ, privacy and the three how-to guide pages (`/how-to/doordash/`, `/how-to/netflix/`, `/how-to/uber/`):
    under 2 kB each, and no React.

### Accessibility

- Zero axe violations, all rules on, via `axe-core` in `pnpm test`:
  - `src/homeHydration.test.tsx`: the built index page's body as it ships, before hydration (also the no-JS state)
    and after.
  - `src/ui/App.test.tsx`: the index page before and after a drop (studio open, an error callout shown) and with a
    handle error, rendered in the client inside `Layout`.
  - `src/ui/FaqPage.test.tsx`: the FAQ page with page counting on and off.
  - `src/ui/PrivacyPage.test.tsx`: the privacy page with counting on (box ticked and unticked) and off,
    rendered as shipped: the static page, then the opt-out script (`src/optOut.ts`) run on it.
  - `src/ui/HowToDoorDash.test.tsx`, `src/ui/HowToNetflix.test.tsx`, `src/ui/HowToUber.test.tsx`: each how-to guide
    inside `Layout`.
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

## Measured, not yet enforced

Sizes are gzip at zlib's default level, one file at a time, summed over each page's module scripts, its islands'
component and renderer modules, their static imports, and its inline scripts. The walk is in `src/modulePreload.ts`, which also gives each page a `modulepreload`
for every chunk it imports.

Measured 2026-12-01 in job 021. On the same files, Vite's build report said 89.1 kB for the index page
where this method says 88.3 kB; Astro prints no gzip sizes.

- JS: 89.0 kB across the index page's chunks, 68.7 kB of it React, React DOM and Astro's React renderer, plus 2.0 kB
  of Astro's inline island loader in the HTML: 91.0 kB in all. It was 88.3 kB before Astro, when the header, footer
  and page counting also ran in React. The `client:load` island costs 3.7 kB over mounting the app from a bundled script
  (87.3 kB): the inline loader, and 1.7 kB of chunks for the renderer and React split across more files. In return the
  app's HTML is rendered at build time and hydrated. The 91.1 kB cap is under "Tests and build".
  - Lazy, behind `React.lazy`: the `VideoStudio` chunk (renderer, encoder, mediabunny), 67.4 kB, and a 0.7 kB `fonts` chunk fetched beside it.
    Both load only after a drop or a lookup.
  - FAQ page 0.5 kB (the page-count script), privacy page 1.0 kB (page count plus opt-out). Both were about 71 kB with React.
    Each how-to guide (DoorDash, Netflix, Uber) is 0.5 kB, the page-count script only (job 023).
    Their 2 kB cap is under "Tests and build".
  - The vendored Umami tracker (`public/umami.js`, 4.5 kB) loads async when counting is on.
    The owner chose analytics, so it is outside the 2 kB rule.
  - Direction: must not grow by more than 2 kB without a reason in the PR.
    Report the lazy `VideoStudio` chunk in the PR when it changes.
- Job 023, measured 2026-12-01 by the same walk: index page 88.8 kB of chunks plus 2.1 kB inline, 90.9 kB in all;
  `main` measured the same way the same day gave 88.9 kB plus 2.1 kB. Dropping the export cards saved 0.1 kB.
- CSS: 4.87 kB in job 023 (measured 2026-12-02), up from 4.76 kB: linked works-with pills with an arrow, subheadings and ordered lists in
  the guide pages, wrapping file paths and file names, underlined guide links in step 1, less the export cards' rules. Before that, 4.76 kB (candy tokens, large radii, the DM Sans and DM Mono `@font-face` rules, the GitHub handle form, the stitched corner ribbon).
  The pre-Astro build's was 4.71 kB by this method. Job 021 added one `@media (scripting: none)` block, which hides
  the opt-out without JS.
  Direction: report in the PR when it changes.
- Fonts: three self-hosted families, `font-display: swap`, latin downloads. Every page preloads the latin Fredoka
  and DM Sans files, because its text is static HTML and would otherwise paint in the fallback and shift on swap.
  - Fredoka: display, variable, 29.7 kB woff2.
  - DM Sans: body and small video text, variable, 36.9 kB.
  - DM Mono: video scene labels, weight 500 only, 15.0 kB. Every page carries its `@font-face` rule for the canvas,
    but the file downloads only when the video studio draws or exports.
  - Direction: no remote fonts (CSP). Another family needs a reason in the PR.
- Test count: 420 (job 023; was 340). Job 023 deleted names.test.ts once vendorNames became the registry's own names, so it could no longer fail. Direction: must not fall.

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
