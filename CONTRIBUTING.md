# Contributing

Thanks for helping out. To set up the project and run the checks, see [Develop](README.md#develop) in the README. The
quality bar for every change is in [CONSTRAINTS.md](CONSTRAINTS.md).

## Adding a source

A source (a "vendor") is a service OpenWrapped can make a wrap from. Some read a data export the user drops in, like
Netflix or DoorDash. Others look up a handle, like GitHub or Hacker News.

### 1. Write the parser

1. Add a parser in `src/vendors/`. Its `wrap()` returns `{ slides }`. See `Vendor` in `src/domain.ts` for the full
   shape. (Netflix also returns `profiles`, one wrap per person on a shared export.)
2. Register it in `src/vendors/index.ts`.
3. Add its name to the page description in `src/pages/index.astro`. The layout, `src/layouts/Base.astro`, uses that
   description for both the meta description and `og:description`.

### 2. Test it

Add a fixture test, following `src/vendors/doordash.test.ts`. Shared fixtures live in `src/vendors/fixtures.ts`.

### 3. Write a guide (file-based sources)

A source that reads a file needs a how-to guide:

1. Set the vendor's `guide` to `how-to/<source>/`.
2. Add the page, `src/pages/how-to/<source>.astro`.
3. Add a component and its test, following `src/ui/HowToDoorDash.tsx`.
4. List the component in `src/ui/HowTo.test.tsx`.

A handle source in `src/vendors/handles.ts` can set `guide` the same way, as Hacker News does.

You don't need to add the guide page to `src/builtSite.test.ts` or `src/meta.test.ts`. They read the guide pages from
`vendors` and `handleSources`.

### 4. Add a sample

Every source needs a sample in `src/vendors/samples.ts`: a seeded export or activity, run through the source's own
parser. The home page's See a sample wrap button and the guide's pictures both use it.

Then render its cards, end frame and clip into `public/samples/<source>/`:

```sh
pnpm dev --port 5450        # in one terminal
node scripts/samples.mjs    # in another
```

See Assets in [CLAUDE.md](CLAUDE.md) for details on these files.
