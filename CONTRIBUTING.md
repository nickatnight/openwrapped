# Contributing

Thanks for helping out. To set up the project and run the checks, see [Develop](README.md#develop) in the README. The
quality bar for every change is in [CONSTRAINTS.md](CONSTRAINTS.md).

## Adding a source

A source (a "vendor") is a service OpenWrapped can make a wrap from. Some read a data export the user drops in, like
Netflix or DoorDash. Others look up a handle, like GitHub or Hacker News.

### 1. Write the parser

1. Add a parser in `src/lib/vendors/`. Its `wrap()` returns `{ slides }`. See `Vendor` in `src/types/domain.ts` for the
   full shape. (Netflix also returns `profiles`, one wrap per person on a shared export.)
2. Register it in `src/lib/vendors/index.ts`. For a file source, set `wrap` there to `lazyParser('<source>')`. That
   loads `src/lib/vendors/parsers.ts`, the one chunk every file parser shares, and calls its export named
   `<source>`. So also export the parser's `wrap` from `parsers.ts` under that name.
3. Add its name to the page description in `src/pages/index.astro`. The layout, `src/layouts/Base.astro`, uses that
   description for both the meta description and `og:description`.
4. Add it to the source list in the README.
5. If its file can be dropped outside a ZIP and has an extension the file picker doesn't accept yet (Eventbrite added
   `.json`), add the extension to `accept` in `src/components/home/DropZone.tsx` and name it in the hint below the
   button. A test in `src/components/home/App.test.tsx` fails until both match every source's `filePattern`.

### 2. Test it

Add a fixture test, following `src/lib/vendors/doordash.test.ts`. Shared fixtures live in `src/lib/vendors/fixtures.ts`.

### 3. Write a guide (file-based sources)

A source that reads a file needs a how-to guide:

1. Set the vendor's `guide` to `how-to/<source>/`.
2. Add the page, `src/pages/how-to/<source>.astro`.
3. Add a component and its test, following `src/components/guides/HowToDoorDash.tsx`.
4. List the component in `src/components/guides/HowTo.test.tsx`.
5. Add the guide page to the guide-page JS cap and the component's test to the axe list in
   [CONSTRAINTS.md](CONSTRAINTS.md). In the README's source list, link the source's name to the guide.

A handle source in `src/lib/vendors/handles.ts` can set `guide` the same way, as Hacker News and Bluesky do.

You don't need to add the guide page to `tests/builtSite.test.ts` or `tests/meta.test.ts`. They read the guide pages
from `vendors` and `handleSources`.

### 4. Add a sample

Every source needs a sample in `src/lib/vendors/samples.ts`: a seeded export or activity, run through the source's own
parser. The home page's See a sample wrap button and the guide's pictures both use it.

A few lists name each source by hand, so add the new one to each:

- `wanted` in `scripts/samples.mjs`: the cards to render (four for a source with a guide). A source with a guide also
  goes in `guided` there, which renders its end frame and the clip its guide plays.
- `guided` in `src/components/faq/FaqPage.tsx`, for a source with a guide: its end frame joins the FAQ's services
  answer. Also change the column count in `.qa.aside > .ends` in `src/styles/global.css` to the new number of end
  frames. A test in `tests/builtSite.test.ts` fails until they match.
- The first-card table in `src/components/home/Showcase.test.tsx`: the card that the home page's "What's in a
  wrap" section shows first.
- The verbs in the Busiest day sentence in `src/components/home/Showcase.tsx` and its test, if none of them fits what
  the new source counts (Eventbrite added "attended").
- The sentence in `scripts/og.mjs`: the share image names every source.

Then render its cards, end frame and clip into `public/samples/<source>/`, and remake the share image:

```sh
pnpm dev --port 5450        # in one terminal
node scripts/samples.mjs    # in another
node scripts/og.mjs         # after samples.mjs; needs no dev server
```

`scripts/samples.mjs` rewrites every service's files, and its H.264 clips differ byte for byte on every run.
Use `git checkout` to restore any other service's file you didn't mean to change. Look at `public/og.png` to check the
share image's sentence still fits. See Assets in [AGENTS.md](AGENTS.md) for details on these files.
