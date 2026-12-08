# openwrapped

The quality bar is [CONSTRAINTS.md](CONSTRAINTS.md). Read it before writing code, and never weaken it to make a change
pass. This file explains how the repo and its checks work.

## Commands

- `pnpm exec tsc`, `pnpm lint`, `pnpm test`, `pnpm build`: the four checks CI runs. All must pass before a commit.
- `pnpm format`: fixes formatting and import order.

## Where code goes

An import that leaves its folder uses `@/` (`@/lib/format`); an import within one folder uses `./`. Biome enforces the
import directions below (see Architecture).

- `src/pages/`: routes only. Each page renders its component inside `@/layouts/Base.astro`.
- `src/layouts/`: the page shell, `Base.astro` and `Layout.tsx`. Imports nothing from the studio or `src/lib/video`.
- `src/components/ui/`: small components and helpers that more than one page uses (`DocTitle`, `Loop`, `breakAfter`,
  `leaves`). `leaves` lists what each action sends. The home page's "What leaves this tab" table and the Privacy
  picker both show its rows.
- `src/components/<feature>/`: one folder per page or kind of page (`home` for the index island, `guides`, `faq`,
  `privacy`). Uses `src/lib/video` and `src/components/studio` only as types or through `import()` (the studio and
  its fonts). Components never go under `src/pages/`, which coverage skips.
- `src/components/studio/`: the React side of the lazy video studio. Imports nothing from other components or from
  layouts.
- `src/lib/`: framework-free TypeScript, no React. `ingest/` reads files, `vendors/` holds one parser per source and
  the registries that list them (`index.ts` for files, `handles.ts` for handles), and `video/` renders and encodes.
  For each file vendor, `index.ts` holds the name, the file pattern, the path to its how-to guide and the line that
  says how the export arrives. It loads `parsers.ts` with `import()` (see Lazy chunks). `vendors/` never imports
  `video/`.
  `ingest/`, `format.ts`, `errorMessage.ts`, `year.ts`, `analytics.ts` and `csp.ts` import neither `vendors/` nor
  `video/`.
- `src/scripts/`: the page scripts Astro bundles from `<script>` tags. They import only `@/lib/analytics`.
- `src/styles/global.css`: the site's one stylesheet.
- `src/types/`: shared types, no runtime values.
- `tests/`: tests of the built site. Every other test sits in the folder of the code it tests.

## Git

- Every commit, merge commits included, is a conventional commit: `type(scope): subject`.
- Branches are named `emgee/<NNN>-<kebab-slug>`, with `NNN` the next job number, zero-padded to three digits.
- Every pull request body follows `.github/PULL_REQUEST_TEMPLATE.md`, every section filled in.

## CSP

- The CSP is a `<meta>` that Astro writes from `security.csp` in `astro.config.ts`, which passes it every directive
  `cspFor()` in `src/lib/csp.ts` returns. Astro writes it in every `astro build`, whatever `NODE_ENV` is, and never in
  dev (dev needs a websocket for hot reload).
- Astro adds `script-src 'self'` and `style-src 'self'` with sha256 hashes of its own inline code (the island loader,
  its `client:*` directive scripts, the island style rule). `astro.config.ts` turns off stylesheet and script inlining,
  so nothing else ships inline. `tests/builtSite.test.ts` checks on a real build that the other directives equal
  `cspFor()` and that every inline script and style has its hash in the policy.
- Why each `connect-src` entry is safe:
  - Paths are exact because a source ending in `/` matches every path under it.
  - GitHub defines only GET on the three search paths, so the page can't post to GitHub's write endpoints. Requests
    omit credentials and the page holds no token.
  - GitLab's write endpoints under `https://gitlab.com/api/v4/users/` need a signed-in token or session; requests omit
    credentials and the page holds no token.
  - The Hacker News Search path is a read-only search endpoint that needs no key.
  - The Bluesky path is a read-only XRPC query (GET only) on Bluesky's public AppView, which takes no sign-in;
    requests omit credentials and the page holds no token.
  - The Umami path is the one endpoint the tracker posts to. The tracker is vendored (`public/umami.js`), so
    `script-src` needs no host, and its `data-domains` limits counting to openwrapped.com.
- As well as the CSP, `src/layouts/Base.astro` sets `<meta name="referrer" content="strict-origin">` before anything
  the page loads. A lookup puts the handle in the address, and this keeps the full address out of every request's
  Referer. `tests/builtSite.test.ts` checks that every built page has it.

## Lint and format

- The 27 `"error"` rules in `biome.json` replace the old ESLint setup (typescript-eslint `recommended`, react-hooks
  `rules-of-hooks` and `exhaustive-deps`). They are explicit because Biome ships some at info level, which
  `--error-on-warnings` does not fail, and an upgrade could move others there.
- `ignoreRestSiblings: false` makes an unused binding next to a `...rest` fail, as under typescript-eslint.
- After Biome, `pnpm lint` runs a `git grep` for `@ts-ignore`, `@ts-nocheck` and `@ts-expect-error` in `.ts`, `.tsx`,
  `.mts` and `.cts` files, because Biome's `noTsIgnore` covers only `@ts-ignore`.
- `organizeImports` order: node, then `react`/`react-dom`, then packages, then the `@/` alias, then relative paths.
- Format excludes git-ignored files (`.gitignore`, and `.git/info/exclude`, which keeps `.emgee/` out), `public/umami.js`
  and `pnpm-lock.yaml`. HTML, including `.astro` markup, is not formatted: Biome's HTML formatter is experimental.
- `html.experimentalFullSupportEnabled` lets Biome lint `.astro` frontmatter knowing what the template uses (otherwise
  every import a template uses reads as unused). It changes no rule level.
- `tsc` does not check `.astro` files (no `@astrojs/check`, Gate 1 decision D).

## Tests and build

- `pnpm test` first runs three real `astro build`s into a temp dir (Vitest global setup `tests/builtSite.setup.ts`):
  with and without an Umami ID, and under `NODE_ENV=test`. Tests that read built pages use them.
- The `baseline-widely-available` build target keeps CSS prefixes and fallbacks (`astro.config.ts`).
- jsdom has no layout, which is why contrast and reflow are checked in Chrome.

## Architecture

- Imports point one way, from each level to the levels below it, never back up:
  1. UI: `src/pages`, `src/layouts`, and `src/components` other than `studio/`.
  2. Video: `src/components/studio` and `src/lib/video`.
  3. Domain and ingest: the rest of `src/lib`, and `src/types`.

  Biome's `noRestrictedImports` enforces this, so it needs no extra tool.
- `noRestrictedImports` also flags type-only imports, so the "components import video only as types" rule is checked
  by the GritQL plugin `no-static-video-in-ui.grit`.
- Pages and layouts render at build time. `src/components/home` loads the studio with `import()`.
- The page scripts `src/scripts/count.ts`, `src/scripts/optOut.ts` and `src/scripts/pause.ts` import only
  `src/lib/analytics.ts`, so FAQ, Privacy and the how-to guides stay small. `pause.ts` is the one pause control for
  every looping clip and cycling card set (`[data-cycles]`), as WCAG 2.2.2 requires.
- The home page's `<App client:load />` is rendered at build time and hydrated. The island costs 3.7 kB over mounting
  from a bundled script (the inline loader, and 1.7 kB of chunks for the renderer and React split across more files).

## Lazy chunks

- `VideoStudio` (renderer, encoder, mediabunny) loads behind `React.lazy`, with a small `fonts` chunk beside it, only
  after a drop or a lookup.
- `github`, `gitlab`, `hackernews` and `bluesky` load behind `import()` in `src/lib/vendors/handles.ts`, each on the
  first lookup for its source. Each imports the `stats` chunk, which `parsers` imports too.
- `parsers` (`src/lib/vendors/parsers.ts`) holds the Netflix, Uber, DoorDash, Eventbrite and Lyft parsers and PapaParse.
  It loads behind one `import()` in `src/lib/vendors/index.ts` on the first drop, whichever service the file is from.
  The five share one chunk so that every drop fetches the same files, and the host's request log can't tell which
  service a file came from. A chunk per vendor (`netflix.<hash>.js` and so on) would put the service's name in the
  request log. `tests/builtSite.test.ts` fails if a built chunk is named for a file vendor. If `parsers` fails to load,
  the section for each dropped file asks for a reload (`src/components/home/ParserLoadFailure.test.tsx`).
- `load` (the file reader) and the `browser` chunk it imports (fflate) load behind `import()` in
  `src/components/home/useWraps.ts` on the first drop. `VideoStudio` imports the same `browser` chunk, so a lookup with
  no drop fetches it with the studio.
- `samples` (`src/lib/vendors/samples.ts`, the bundled sample wraps) loads behind `import()` in
  `src/components/home/useWraps.ts` the first time someone clicks See a sample wrap. It imports `parsers` and the
  `github`, `gitlab`, `hackernews` and `bluesky` chunks statically, so the first sample of any service fetches all
  five.
  `tests/builtSite.test.ts` checks it stays out of the index page. The home page's showcase ("What's in a wrap") needs
  the slide titles and card names before that, and the hero's phone needs the Netflix cards and their text, so `holds()`
  and `stage()` in `src/components/home/holds.ts` make them at build time and `src/pages/index.astro` passes them to the
  island as props.

## Lookups

- A GitHub lookup makes at most five search calls: the user, two commit pages, pull requests and issues. GitHub
  allows ten a minute without a sign-in. The tab caches each handle and year, so looking one up again makes no calls.
  After a rate limit, `src/components/home/useWraps.ts` shows a countdown, then runs the lookup again, at most twice in
  a row.
- A lookup that works writes `?<source>=<handle>` to the address with `history.replaceState`, using each source's
  `queryParam` in `src/lib/vendors/handles.ts`. On load, `src/components/home/HandleForm.tsx` reads the first key it
  finds and runs that lookup. At Gate 1, job 044 put the handle in the query, not the hash. A hash never leaves the
  browser, but the page's in-page links replace it, which would drop the handle. The cost is that opening a shared
  link sends the handle to the host. The `leaves` table and the Privacy page both say so.
- The progress line under the form counts every response the lookup's `fetch` receives. Counting there, not in each
  source's parser, gives all four sources the line without changing their chunks.
- `.handle-message-slot::before` in `src/styles/global.css` holds a hidden copy of the longest progress line (Hacker
  News with a two-digit page count). It reserves that line's height, so the slot keeps one height as the text changes.
  When you change the wording in `HandleForm.tsx`, change this copy too. No test checks that they match.
- Under 600 px, `--to-look-up-without-phone` in `src/styles/global.css` is the home hero's height down to Look up's
  bottom edge, without the phone. It sizes the phone so that Look up stays on the first screen. After any change to
  the hero's text or spacing on phones, measure Look up's bottom edge again in Chrome at 375×667 and 390×844. No test
  checks it.

## Measuring sizes

- Sizes are gzip at zlib's default level, one file at a time, summed over each page's module scripts, its islands'
  component and renderer modules, their static imports, and its inline scripts. The walk is in
  `src/lib/modulePreload.ts`, which also gives each page a `modulepreload` for every chunk it imports.
- Measure the JS cap on the build with an Umami ID (the one `tests/builtSite.test.ts` checks). The build without one is
  about 0.012 kB smaller.
- Vite's build report reads slightly higher than this method; Astro prints no gzip sizes.
- Changing a lazy chunk changes the hash in its file name. The `import()` strings that load it change with it, so the
  index page's JS, and `samples`, move by about 0.001 kB gzipped. In island code, the minifier keeps a module-level
  `const` as a variable, which costs about 0.004 kB. It inlines a `const` declared inside the function that uses it.
- The index page's `rolldown-runtime` chunk carries a namespace helper (about 0.09 kB) because `parsers` is both
  loaded with `import()` and imported directly by `samples`. Job 047 tried `export * as` and a plain exported object;
  neither removed it.
- Page media is the bytes on disk (already compressed) of every distinct `/samples/` file a page's `src` and `poster`
  attributes name, summed. Lazy images count though they load only near the viewport. A clip counts though it never
  loads under reduced motion; otherwise `autoplay` fetches all of it at page load, wherever it sits, so a clip goes
  only where it shows in the first screens. Privacy's clip, further down, has controls and `preload="none"` instead:
  it counts, but loads only when played. The home showcase renders only the picked service's cards (Netflix's two at
  first); another service's cards load when it is picked and are not counted.
- When you change a measured number, update its row in CONSTRAINTS.md and give the delta and its cause in the PR, not
  in the file.

## Assets

- `public/samples/<service>/` holds frames and clips of the sample wraps (`src/lib/vendors/samples.ts`): 432x768 cards,
  the end frame, and a 480x270 H.264 clip with its WebP poster. `node scripts/samples.mjs`, with `pnpm dev --port 5450`
  running, remakes them all in headless Chrome with the site's own renderer and encoder. Rerun it after any change to
  the cards or the samples. The H.264 output differs byte for byte between runs, so check out unchanged clips again.
- `scripts/samples.mjs` sets each guide clip's bitrate from a byte budget, `guideClipBytes`, because
  `tests/builtSite.test.ts` fails a clip of 100 kB or more. The budget counts the whole file as video, so if a clip goes
  over, lower the budget, not the test.
- The home hero's phone plays no clip. It cycles the Netflix sample's card images in CSS, and `pause.ts` pauses them.
  The samples are images and video, so they download no font.
- `public/og.png`, the share image, is the home page's first screen: the headline beside a phone with Netflix's first
  card, among three sample cards. `node scripts/og.mjs`
  remakes it in headless Chrome from the files in `public/samples/` (no dev server), so rerun it after `samples.mjs`.
  It quantizes to 256 colours with sharp to stay under the 150 kB `tests/meta.test.ts` allows. Its sentence names every
  source by hand, so a new source means editing it and rerunning the script.
- The home showcase shows each service's first card and its end frame (GitHub and GitLab: their one card). How it works
  shows Uber's and Hacker News's end frames.
- Fonts are self-hosted, `font-display: swap`, latin only. Every page preloads Fredoka and DM Sans, because its text is
  static HTML and would otherwise paint in the fallback and shift on swap. DM Mono (video chart axis labels, weight 500)
  has its `@font-face` on every page for the canvas, but downloads only when the studio draws or exports.
- Until DM Sans loads, body text paints in `DM Sans Fallback`, the second family in `--font-body`. On Android it
  paints in `DM Sans Fallback Roboto`, the third. Four `@font-face` rules at the top of `src/styles/global.css`
  define them. Each resizes a local font to DM Sans's metrics, so where that font is installed, the swap moves almost
  no text:
  - `DM Sans Fallback` weight 400 uses Arial, or Liberation Sans or Arimo, which have Arial's glyph widths. Its
    `local()` list names Arimo by its variable-font name and by its static-font names.
  - `DM Sans Fallback` weights 600 to 700 use the bold faces of the same three fonts.
  - `DM Sans Fallback Roboto` is for Android, which has none of those three fonts. It uses Roboto and Roboto Bold.
  - The Roboto Bold face finds a font only on Android 11 and older, which install Roboto Bold as a separate font.
    Android 12 and later ship Roboto as one variable font, and Chrome's `local()` finds only its regular weight, under
    the names `Roboto` and `Roboto-Regular`. There, bold body text paints in that regular weight and can still rewrap.
    At 768 px, when DM Sans swaps in, the handle form's source buttons wrap to a second row and move the form (CLS
    about 0.08). Keep the bold face, which costs nothing where it fails. Don't add `local('Roboto')` to it, because
    600-weight text would then paint in an unbolded regular face.
  - The `size-adjust`, `ascent-override`, `descent-override` and `line-gap-override` values come from capsize
    (`@capsizecss/unpack` and `@capsizecss/core`'s `createFontStack`, not project dependencies), run on the DM Sans
    latin woff2. For Roboto 400, the Roboto entry in `@capsizecss/metrics` gives the same values. For the Roboto Bold
    face, fontTools made a static copy of DM Sans at weight 650, the middle of the face's 600 to 700 range, and capsize
    matched Roboto Bold to that copy. If the DM Sans woff2 changes, recompute every face's values and measure the
    layout shift (CLS) again.
  - capsize matches average glyph width, so a line that only just fits can still break differently.
  - `tests/builtSite.test.ts` checks that `:root` uses `--font-body`, and that the two fallbacks come second and third
    both in `--font-body` and in the computed font of the home page's first `main p`. It also checks that each
    fallback face has the four overrides and loads only `local()` fonts.
- Text line lengths (`max-width` on text blocks) use `em`, not `ch`. A `ch` is the width of "0" in the font on screen. Arial's "0" is much narrower
  than DM Sans's, so a `ch` width changes when DM Sans swaps in. One `ch` of DM Sans is about 0.684em, so `60ch`
  became `41em`. Use `em` for any new line length.

## CI

- Runs on `main` are serialized: one running, at most one pending, and a newer run replaces the pending one, so the
  newest commit is always checked.
- Coverage (`@vitest/coverage-v8`) uploads to Codecov. It covers every file under `src/` except tests and the route
  pages (`src/pages/**`). Only `astro build` renders those pages, and `tests/builtSite.test.ts` and `tests/meta.test.ts`
  check them on the real build.
