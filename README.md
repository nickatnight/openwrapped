# OpenWrapped

<p align="center">
  <a href="https://github.com/nickatnight/openwrapped/actions/workflows/ci.yml"><img src="https://github.com/nickatnight/openwrapped/actions/workflows/ci.yml/badge.svg?branch=main" alt="CI"></a>
  <a href="https://codecov.io/gh/nickatnight/openwrapped"><img src="https://codecov.io/gh/nickatnight/openwrapped/branch/main/graph/badge.svg" alt="codecov"></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-blue.svg" alt="License: MIT"></a>
</p>

OpenWrapped turns your own data into a Wrapped-style recap: an MP4 video and a set of PNG cards. It works from a data export or a public username. Your browser reads your files and never uploads them. Try it at [openwrapped.com](https://openwrapped.com).

## Supported sources

From a data export, each with a step-by-step guide:

- [Netflix](https://openwrapped.com/how-to/netflix/): viewing history. If two or more profiles watched, you can also make a wrap for each one.
- [Uber](https://openwrapped.com/how-to/uber/): rides, Uber Eats orders, or both.
- [DoorDash](https://openwrapped.com/how-to/doordash/): orders.
- [Eventbrite](https://openwrapped.com/how-to/eventbrite/): ticket orders.

From a username, with no export:

- GitHub: public commits, pull requests and issues.
- GitLab (gitlab.com only): public pushes, merge requests and issues.
- [Hacker News](https://openwrapped.com/how-to/hacker-news/): stories, their points, and comments. Usernames are case-sensitive.

No export yet? On the home page, press See a sample wrap, or pick a service under "What's in a wrap" first. It plays a wrap made from sample data that ships with the site.

## Privacy

Your browser reads your files and never uploads them. A lookup sends only the following, and only to the service you pick. It never sends anything from your files. When the build counts visits (below), the page counter also learns that a lookup happened, by the event name `lookup`, never the handle.

- GitHub: the handle and the year.
- GitLab: the username, the account number GitLab returns for it, and the year, with no cookies ([GitLab's privacy statement](https://about.gitlab.com/privacy/)).
- Hacker News Search (`hn.algolia.com`), which Algolia runs: the username and the start and end of the year, with no cookies ([Algolia's privacy policy](https://www.algolia.com/policies/privacy)).

That service also sees your IP address, as with any site that uses its API. The built site's Content Security Policy lets pages load only the site's own files. It lets them connect only to these API paths: GitHub's user, commit and issue search, GitLab's `/api/v4/users` and every path under it, and Hacker News Search's `/api/v1/search_by_date`. When the build sets an Umami website ID, it also allows Umami Cloud's page counter. That counter gets page views, and the name of four actions (`sample`, `lookup`, `drop`, `save`) with the same details as a page view, never a handle or anything from a file. The counter skips visitors who send Do Not Track or Global Privacy Control, or who opt out. The full policy is at [openwrapped.com/privacy/](https://openwrapped.com/privacy/).

## Develop

You need Node 24 and pnpm (`packageManager` in `package.json` pins the version).

```sh
pnpm install
pnpm dev        # Astro dev server
pnpm test       # Vitest, after three test builds of the site
pnpm lint       # Biome, then a check for TypeScript suppression comments
pnpm format     # apply Biome formatting and safe fixes
pnpm exec tsc   # type check
pnpm build      # type check, then build to dist/
pnpm preview    # serve dist/; only built pages have the Content Security Policy
```

The site counts page views and four named events (`sample`, `lookup`, `drop`, `save`) only when you build it with an Umami website ID: `VITE_UMAMI_WEBSITE_ID=<id> pnpm build`. CI reads it from the `VITE_UMAMI_WEBSITE_ID` repository variable, so a fork builds without analytics unless it sets its own. To serve a fork from a sub-path, set `base` in `astro.config.ts`, with a trailing slash (`/openwrapped/`).

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md) for how to add a source. The quality bar for every change is in
[CONSTRAINTS.md](CONSTRAINTS.md).
