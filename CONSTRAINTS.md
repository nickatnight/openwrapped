# Constraints

Last reviewed: 2026-12-01 (job 005-animated-video-templates refreshed the JS size and test count; job 004-uber-csv-uploads refreshed the measured rows; job 003-privacy-faq-pages: Umami floor amendment (approved by the user, spec Change 2), axe row for the FAQ and privacy pages, analytics layer rule, sizes; job 006-ci-lint-test-deploy: CI runs the every-commit rows; job 007-codecov-coverage-upload: coverage measured in CI and reported by Codecov)

Read this before writing code. Do not weaken it to make a change pass.

## Floor (always enforced)

- No new suppression comments: `@ts-ignore`, `@ts-expect-error`, `eslint-disable`
- No unimplemented stubs: `throw new Error('Not implemented')`, empty `catch {}` that swallows an error the user should see
- No skipped (`.skip`, `.todo`) or deleted tests without a reason in the commit message
- No network calls from app code except Umami Cloud page views, only when a valid `VITE_UMAMI_WEBSITE_ID` is set at build and the visitor has not opted out or set Do Not Track or Global Privacy Control. File contents, file names, parsed data and vendor names never go to analytics. The build CSP allows only the Umami Cloud host(s) beyond `'self'` (today `connect-src https://gateway.umami.is/api/send`, the one endpoint the tracker posts to; the tracker is vendored, so `script-src` stays `'self'`, and its `data-domains` limits counting to openwrapped.com), and stays `connect-src 'none'` when no ID is set. Privacy is the product.
- No secrets in source
- This file does not get weakened to make a change pass

## Enforced with numbers

| Dimension | Rule | Checked by | Runs at |
|---|---|---|---|
| Types | Zero errors, `strict` + `noUncheckedIndexedAccess` | `pnpm exec tsc` | every commit |
| Lint | Zero errors, incl. `react-hooks` rules | `pnpm lint` | every commit |
| Tests | All pass | `pnpm test` | every commit |
| Build | Succeeds | `pnpm build` | every commit |
| Accessibility | Zero axe violations, all rules on, on the page before and after a drop (studio open, an error callout shown). jsdom has no layout, so contrast is also checked in a real browser: every text pair AA in light and dark | `axe-core` in `src/ui/App.test.tsx` (`pnpm test`); contrast by hand/script in Chrome | every commit; contrast on UI changes |
| Accessibility (pages) | Zero axe violations, all rules on, on the FAQ page (page counting on and off) and on the privacy page with page counting on (box ticked and unticked) and off. The index page's check renders it inside `Layout`, as shipped. Contrast as above | `axe-core` in `src/ui/FaqPage.test.tsx` and `src/ui/PrivacyPage.test.tsx` (`pnpm test`); contrast in Chrome | every commit; contrast on UI changes |
| Architecture | `src/domain.ts`, `src/format.ts`, `src/errorMessage.ts`, `src/ingest/**`, `src/vendors/**` import nothing from `react`, `src/ui/**` or `src/video/**`. `src/domain.ts`, `src/format.ts`, `src/errorMessage.ts` and `src/ingest/**` also import nothing from `src/vendors/**` (the vendor list is passed in). `src/video/**` imports nothing from `src/ui/**`. `src/analytics.ts` and `src/csp.ts` import nothing from `react`, `src/ui/**`, `src/video/**` or `src/vendors/**`. | `no-restricted-imports` in `eslint.config.js` (`pnpm lint`) | every commit |
| Trust boundary | Data parsed from user files is shape-checked or guarded before use; no `!` or `as T` on it without a guard | review | review |

The commands behind the "every commit" rows (`pnpm exec tsc`, `pnpm lint`, `pnpm test`, `pnpm build`) also run in CI (`.github/workflows/ci.yml`) on every pull request and on `main`, after `pnpm install --frozen-lockfile` on Node 24. CI runs the tests as `pnpm test --coverage` and then uploads the report to Codecov (see Coverage below). Runs on `main` are serialized: one running, at most one pending, and a newer run replaces the pending one, so the newest commit is always checked. A run on `main` deploys only when all of them pass. The Chrome contrast checks stay manual.

Why architecture as a lint rule: dependency direction (UI → video → domain/ingest, never back) is the SOLID property this repo most needs to keep, and ESLint already ships the rule, so it costs no new tool.

## Measured, not yet enforced

| Metric | Today (after job 005; main @ 6031d97 in brackets) | Direction |
|---|---|---|
| JS bundle, gzip | 149.0 kB across the index page's bundled chunks (147.1 kB): job 005 added 1.85 kB, all in the index chunk, which leaves 150 to 185 B under the 2 kB rule for the next change to it. Moving `VideoStudio` behind a dynamic import would take the video code out of this total. FAQ and privacy pages 71.1 kB and 71.2 kB (unchanged). Plus the vendored Umami tracker (`public/umami.js`, 4.5 kB), loaded async when counting is on: the owner chose analytics, so it is outside the 2 kB rule | must not grow by more than 2 kB without a reason in the PR |
| CSS bundle, gzip | 4.2 kB (4.2 kB, unchanged) | report in the PR when it changes |
| Display font | one self-hosted variable family, latin subset 29.7 kB woff2, `font-display: swap` | no remote fonts (CSP); a second family needs a reason in the PR |
| Test count | 115 (82) | must not fall |

## Not enforced (and why)

- Coverage: measured, not enforced. CI runs `pnpm test --coverage` (`@vitest/coverage-v8`, every file under `src/` except tests) and uploads `coverage/lcov.info` to Codecov on every pull request and on `main`. No threshold fails CI, and a failed upload doesn't either. Tests are still written per new pure function (see spec).
- Performance budgets (Lighthouse): no Lighthouse run in CI yet; the JS and CSS sizes above are the proxy. Add a Lighthouse row when the site has a deploy to measure.

## Exceptions

| ID | Rule | Path | Reason | Owner | Expires |
|---|---|---|---|---|---|
| (none) | | | | | |
