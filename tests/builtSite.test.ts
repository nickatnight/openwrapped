// @vitest-environment jsdom
import { createHash } from 'node:crypto'
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { gzipSync } from 'node:zlib'

import { assert, describe, expect, inject, test } from 'vitest'

import { holds } from '@/components/home/holds'
import { cspFor } from '@/lib/csp'
import { staticImports } from '@/lib/modulePreload'
import { vendors } from '@/lib/vendors'
import { handleSources } from '@/lib/vendors/handles'
import { optOutIds } from '@/scripts/optOut'

import { TEST_UMAMI_ID } from './builtSite.setup'

const site = inject('builtSite')
const guides = [...vendors, ...handleSources].flatMap((s) =>
  s.guide ? [`${s.guide}index.html`] : [],
)
const pages = ['index.html', 'faq/index.html', 'privacy/index.html', ...guides]

const parse = (dir: string, file: string) =>
  new DOMParser().parseFromString(readFileSync(join(dir, file), 'utf8'), 'text/html')

const scriptSrcs = (dir: string, file: string) =>
  [...parse(dir, file).querySelectorAll('script[src]')].map((s) => s.getAttribute('src') ?? '')
const islandModules = (dir: string, file: string) =>
  [...parse(dir, file).querySelectorAll('astro-island')].flatMap((island) =>
    ['component-url', 'renderer-url'].map((name) => island.getAttribute(name) ?? ''),
  )
const staticScripts = (dir: string, file: string) =>
  staticImports(dir, [...scriptSrcs(dir, file), ...islandModules(dir, file)])
// React's production builds link every error code to this page.
const hasReact = (scripts: Map<string, string>) =>
  [...scripts.values()].some((code) => code.includes('https://react.dev/errors/'))
const CSP_META = 'meta[http-equiv="content-security-policy" i]'
const policy = (dir: string, file: string) => {
  const metas = parse(dir, file).head.querySelectorAll(CSP_META)
  expect(metas).toHaveLength(1)
  const directives = (metas[0]?.getAttribute('content') ?? '')
    .split(';')
    .map((directive) => directive.trim())
    .filter(Boolean)
  const sources = (name: string) =>
    directives
      .find((directive) => directive.startsWith(`${name} `))
      ?.split(' ')
      .slice(1) ?? []
  return {
    directives,
    fromCspFor: directives.filter((directive) => !/^(script|style)-src /.test(directive)),
    script: sources('script-src'),
    style: sources('style-src'),
  }
}
const sha256 = (code: string) => `'sha256-${createHash('sha256').update(code).digest('base64')}'`
const gzipKb = (scripts: Map<string, string>) =>
  [...scripts.values()].reduce((sum, code) => sum + gzipSync(code).length, 0) / 1000

describe.each([
  {
    build: 'with an Umami ID',
    dir: site.counted,
    id: TEST_UMAMI_ID,
  },
  { build: 'without an Umami ID', dir: site.uncounted, id: '' },
])('the site built $build', ({ dir, id }) => {
  test.each(pages)(
    '%s ships its header and footer as HTML, with the trademark notice once, in the footer',
    (file) => {
      const body = parse(dir, file).body
      expect(body.textContent?.match(/not affiliated/gi)).toHaveLength(1)
      expect(body.querySelector('header nav[aria-label="Site"]')).not.toBeNull()
      expect(body.querySelector('footer nav[aria-label="Footer"]')?.textContent).toBe(
        'Get your dataFAQPrivacyGitHub',
      )
      expect(body.querySelector('footer')?.textContent).toMatch(
        /^OpenWrapped.*Not affiliated with .+\. Wrapped® is a registered trademark of Spotify AB\.$/,
      )
    },
  )

  test.each(pages)('%s declares its language and a title', (file) => {
    const doc = parse(dir, file)
    expect(doc.documentElement.lang).toBe('en')
    expect(doc.title).toMatch(/OpenWrapped/)
  })

  test.each(pages)(
    "%s carries cspFor()'s policy, with only hashes added for inline code",
    (file) => {
      const { directives, fromCspFor, script, style } = policy(dir, file)
      expect(fromCspFor).toEqual(cspFor(id))
      expect(directives).toHaveLength(cspFor(id).length + 2)
      for (const sources of [script, style]) {
        expect(sources[0]).toBe("'self'")
        for (const source of sources.slice(1)) expect(source).toMatch(/^'sha256-[\w+/]+=*'$/)
      }
      expect(style).toEqual([
        "'self'",
        sha256('astro-island,astro-slot,astro-static-slot{display:contents}'),
      ])
      // Astro's 5 client:* directive scripts and its island loader (prod and dev). If an Astro upgrade
      // changes the count, check what the new hashes allow before changing it.
      expect(script).toHaveLength(1 + 7)
    },
  )

  test.each(['privacy/index.html', 'faq/index.html'])(
    '%s shows the connect-src its own policy carries',
    (file) => {
      const shown = [...parse(dir, file).querySelectorAll('.connect li')].map(
        (li) => li.textContent,
      )
      const connect = policy(dir, file).directives.find((d) => d.startsWith('connect-src '))
      expect(['connect-src', ...shown].join(' ')).toBe(connect)
    },
  )

  test.each(pages)('%s puts the CSP before every script and stylesheet it governs', (file) => {
    const head = parse(dir, file).head
    const before = [...head.children].slice(
      0,
      [...head.children].findIndex((el) => el.matches(CSP_META)),
    )
    expect(
      before.filter((el) =>
        el.matches('script, link:not([rel="icon"], [rel="preload"][as="font"])'),
      ),
    ).toEqual([])
    for (const link of before.filter((el) => el.matches('link')))
      expect(link.getAttribute('href')).toMatch(/^\/(?!\/)/)
  })

  test.each(pages)(
    '%s sends only its origin as the referrer before it loads anything, so the handle a lookup puts in the address never leaves in a Referer',
    (file) => {
      const head = [...parse(dir, file).head.children]
      const meta = head.findIndex((el) => el.matches('meta[name="referrer"]'))
      expect(head[meta]?.getAttribute('content')).toBe('strict-origin')
      expect(head.slice(0, meta).filter((el) => el.matches('script, link'))).toEqual([])
    },
  )

  test.each(pages)(
    '%s preloads every chunk its scripts import, so none waits on another',
    (file) => {
      const scripts = scriptSrcs(dir, file)
      const preloads = [...parse(dir, file).head.querySelectorAll('link[rel="modulepreload"]')]
      expect(preloads.length).toBeGreaterThan(0)
      expect(preloads.map((link) => link.getAttribute('href')).sort()).toEqual(
        [...staticScripts(dir, file).keys()].filter((path) => !scripts.includes(path)).sort(),
      )
    },
  )

  test.each(pages)('%s preloads the latin fonts its CSS uses, so text does not swap', (file) => {
    const hrefs = [...parse(dir, file).head.querySelectorAll('link[rel="preload"][as="font"]')].map(
      (link) => link.getAttribute('href') ?? '',
    )
    expect(hrefs).toEqual([
      expect.stringMatching(/\/fredoka-latin-wght-normal\.\w+\.woff2$/),
      expect.stringMatching(/\/dm-sans-latin-wght-normal\.\w+\.woff2$/),
    ])
    for (const href of hrefs) expect(builtCss(dir)).toContain(`url(${href})`)
    // Fonts are fetched in CORS mode; a preload without crossorigin isn't reused and downloads twice.
    for (const link of parse(dir, file).head.querySelectorAll('link[as="font"]')) {
      expect(link.hasAttribute('crossorigin')).toBe(true)
      expect(link.getAttribute('type')).toBe('font/woff2')
    }
  })

  test.each(pages)('%s inlines only the island loader, and its CSP hashes it', (file) => {
    const doc = parse(dir, file)
    const { script, style } = policy(dir, file)
    const island = doc.querySelector('astro-island') !== null
    const inlineScripts = [...doc.querySelectorAll('script:not([src])')]
    const styles = [...doc.querySelectorAll('style')]
    expect(inlineScripts).toHaveLength(island ? 2 : 0)
    expect(styles).toHaveLength(island ? 1 : 0)
    for (const el of inlineScripts) expect(script).toContain(sha256(el.textContent ?? ''))
    for (const el of styles) expect(style).toContain(sha256(el.textContent ?? ''))
    expect([...doc.querySelectorAll('[style]')].map((e) => e.outerHTML)).toEqual([])
  })
})

test('a build under any other NODE_ENV still carries the CSP', () => {
  expect(policy(site.underTestNodeEnv, 'index.html').fromCspFor).toEqual(cspFor(''))
})

test.each([
  ['faq.html', 'faq/'],
  ['privacy.html', 'privacy/'],
])('the old %s address sends visitors on to %s', (file, to) => {
  const doc = parse(site.counted, file)
  expect(doc.querySelector('meta[http-equiv="refresh"]')?.getAttribute('content')).toBe(
    `0; url=${to}`,
  )
  expect(doc.querySelector('link[rel="canonical"]')?.getAttribute('href')).toBe(
    `https://openwrapped.com/${to}`,
  )
  expect(doc.querySelector('script')).toBeNull()
  // Without it the browser asks for /favicon.ico, which 404s.
  expect(doc.querySelector('link[rel="icon"]')?.getAttribute('href')).toBe('favicon.svg')
})

test('the home page runs React, with the video studio left out until import()', () => {
  const scripts = staticScripts(site.counted, 'index.html')
  expect(hasReact(scripts)).toBe(true)
  expect([...scripts.keys()].filter((path) => /VideoStudio/.test(path))).toEqual([])
  expect([...scripts.values()].some((code) => /import\(["'`]\.\/VideoStudio/.test(code))).toBe(true)
})

test('the home page loads each handle fetcher, and one chunk of every file parser and PapaParse, only through import()', () => {
  const scripts = staticScripts(site.counted, 'index.html')
  for (const chunk of ['github', 'gitlab', 'hackernews', 'bluesky', 'parsers']) {
    expect([...scripts.keys()].filter((path) => path.includes(`${chunk}.`))).toEqual([])
    const lazy = new RegExp(`import\\(["'\`]\\./${chunk}\\.`)
    expect([...scripts.values()].some((code) => lazy.test(code))).toBe(true)
  }
  const papaParseErrorCode = 'UndetectableDelimiter'
  expect([...scripts.values()].some((code) => code.includes(papaParseErrorCode))).toBe(false)
})

test('no chunk is named for a file vendor, so the chunks a drop fetches never say which service it was', () => {
  const files = vendors.map((v) => v.name.toLowerCase())
  const chunks = readdirSync(join(site.counted, '_astro'))
  expect(chunks.filter((chunk) => files.some((vendor) => chunk.startsWith(`${vendor}.`)))).toEqual(
    [],
  )
})

test('the home page leaves the sample wraps out until import(), so only See a sample wrap fetches them', () => {
  const scripts = staticScripts(site.counted, 'index.html')
  expect([...scripts.keys()].filter((path) => /samples/.test(path))).toEqual([])
  expect([...scripts.values()].some((code) => /import\(["'`]\.\/samples/.test(code))).toBe(true)
})

// Chrome's encoder writes an extended (VP8X) WebP: width and height minus one, 24-bit little-endian, at bytes 24 and 27.
// Other lossy encoders write a simple (VP8) one: width and height in the low 14 bits of the 16-bit words at 26 and 28.
const webpSize = (file: Buffer) => {
  const format = file.toString('latin1', 8, 16)
  if (format === 'WEBPVP8X') return [file.readUIntLE(24, 3) + 1, file.readUIntLE(27, 3) + 1]
  if (format === 'WEBPVP8 ') return [file.readUInt16LE(26) & 0x3fff, file.readUInt16LE(28) & 0x3fff]
  throw new Error(`not a lossy WebP: ${format}`)
}
test('the home headline is the sentence, with no clip inside it', () => {
  const h1 = parse(site.counted, 'index.html').querySelector('h1')
  expect(h1?.textContent).toBe('Your 2026, wrapped.')
  expect(h1?.querySelector('video, img')).toBeNull()
})

test.each(guides)(
  '%s shows four cards and the last frame of its sample wrap, shipped at their real size',
  (page) => {
    const images = [...parse(site.counted, page).querySelectorAll('main img')]
    expect(images).toHaveLength(5)
    for (const img of images) {
      expect(webpSize(readFileSync(join(site.counted, img.getAttribute('src') ?? '')))).toEqual([
        432, 768,
      ])
      expect([img.getAttribute('width'), img.getAttribute('height')]).toEqual(['432', '768'])
    }
  },
)

test.each(guides)('%s plays a clip of its sample wrap that ships with the site, muted', (page) => {
  const videos = [...parse(site.counted, page).querySelectorAll('main video')]
  expect(videos).toHaveLength(1)
  for (const video of videos) {
    expect(video.hasAttribute('muted')).toBe(true)
    const poster = readFileSync(join(site.counted, video.getAttribute('poster') ?? ''))
    expect(webpSize(poster)).toEqual([480, 270])
    const source = video.querySelector('source')
    expect(source?.getAttribute('media')).toBe('(prefers-reduced-motion: no-preference)')
    expect(readFileSync(join(site.counted, source?.getAttribute('src') ?? '')).length).toBeLessThan(
      100_000,
    )
  }
})

test.each(pages)(
  '%s names only sample pictures and clips that ship with the site, at their real size',
  (page) => {
    const main = parse(site.counted, page).querySelector('main')
    const images = [...(main?.querySelectorAll('img') ?? [])]
    const posters = [...(main?.querySelectorAll('video[poster]') ?? [])]
    expect(images.length + posters.length).toBeGreaterThanOrEqual(4)
    for (const img of images) {
      const size = [Number(img.getAttribute('width')), Number(img.getAttribute('height'))]
      expect([
        [432, 768],
        [480, 270],
      ]).toContainEqual(size)
      expect(webpSize(readFileSync(join(site.counted, img.getAttribute('src') ?? '')))).toEqual(
        size,
      )
    }
    for (const video of posters) {
      expect(
        webpSize(readFileSync(join(site.counted, video.getAttribute('poster') ?? ''))),
      ).toEqual([Number(video.getAttribute('width')), Number(video.getAttribute('height'))])
      for (const source of video.querySelectorAll('source')) {
        expect(
          readFileSync(join(site.counted, source.getAttribute('src') ?? '')).length,
        ).toBeGreaterThan(0)
      }
    }
  },
)

test("every showcase picture is a 432x768 card on disk, since the built page holds only Netflix's until a pick", () => {
  const pictures = holds().flatMap((h) => h.pictures.map(([src]) => src))
  expect(pictures.length).toBeGreaterThanOrEqual(holds().length)
  for (const src of pictures)
    expect(webpSize(readFileSync(join(site.counted, src)))).toEqual([432, 768])
})

test.each(pages)(
  '%s gives whatever moves on it, looping clips or cycling cards, one pause control, with the script that drives it (WCAG 2.2.2)',
  (file) => {
    const doc = parse(site.counted, file)
    const loops = doc.querySelectorAll('video[loop]')
    const cycles = doc.querySelectorAll('[data-cycles]')
    const controls = [...doc.querySelectorAll('button[data-pauses-loops]')]
    expect(controls.map((b) => b.textContent)).toEqual(
      loops.length
        ? ['Pause the clipPlay the clip']
        : cycles.length
          ? ['Pause the wrapPlay the wrap']
          : [],
    )
    if (loops.length || cycles.length)
      expect(
        [...staticScripts(site.counted, file).values()].some(
          (code) =>
            code.includes('video[loop]') &&
            code.includes('[data-cycles]') &&
            code.includes('data-pauses-loops'),
        ),
      ).toBe(true)
  },
)

test("the home page's wrap cycles its cards, and Pause holds every card where it is", () => {
  const style = document.createElement('style')
  style.textContent = builtCss()
  document.head.replaceChildren(style)
  document.body.replaceChildren(...parse(site.counted, 'index.html').body.childNodes)
  const cards = [...document.querySelectorAll('[data-cycles] img')]
  expect(cards).toHaveLength(5)
  const states = () => cards.map((img) => getComputedStyle(img).animationPlayState)
  expect(states()).not.toContain('paused')
  document.querySelector('[data-cycles]')?.setAttribute('data-paused', '')
  expect(states()).toEqual(Array(5).fill('paused'))
})

test("the home page's first phone card loads first, and is the one sample card it preloads", () => {
  const page = parse(site.counted, 'index.html')
  const cards = [...page.querySelectorAll('[data-cycles] img')]
  expect(cards.map((img) => img.getAttribute('fetchpriority'))).toEqual([
    'high',
    'low',
    'low',
    'low',
    'low',
  ])
  const preloaded = [...page.querySelectorAll('link[rel="preload"][as="image"]')]
    .map((link) => link.getAttribute('href'))
    .filter((href) => href?.startsWith('/samples/'))
  expect(preloaded).toEqual([cards[0]?.getAttribute('src')])
})

test('body text falls back to metric-matched local faces, so DM Sans swaps in without moving the page', () => {
  const style = document.createElement('style')
  style.textContent = builtCss()
  document.head.replaceChildren(style)
  assert(style.sheet)
  const rules = [...style.sheet.cssRules]
  const root = rules.find((r) => r instanceof CSSStyleRule && r.selectorText === ':root')
  assert(root instanceof CSSStyleRule)
  const familiesIn = (stack: string) =>
    stack.split(',').map((f) => f.trim().replaceAll(/['"]/g, ''))
  const families = familiesIn(root.style.getPropertyValue('--font-body'))
  const fallbacks = ['DM Sans Fallback', 'DM Sans Fallback Roboto']
  expect(families.slice(0, 3)).toEqual(['DM Sans Variable', ...fallbacks])
  expect(root.style.getPropertyValue('font-family')).toBe('var(--font-body)')
  const familyOf = (face: CSSFontFaceRule) =>
    face.style.getPropertyValue('font-family').replaceAll(/['"]/g, '')
  const faces = rules.filter(
    (r): r is CSSFontFaceRule => r instanceof CSSFontFaceRule && fallbacks.includes(familyOf(r)),
  )
  expect(faces.map((face) => [familyOf(face), face.style.getPropertyValue('font-weight')])).toEqual(
    fallbacks.flatMap((family) => [
      [family, ''],
      [family, '600 700'],
    ]),
  )
  for (const face of faces) {
    for (const descriptor of [
      'size-adjust',
      'ascent-override',
      'descent-override',
      'line-gap-override',
    ])
      expect(face.style.getPropertyValue(descriptor), descriptor).toMatch(/^\d+(\.\d+)?%$/)
    const src = face.style.getPropertyValue('src')
    expect(src).toMatch(/^local\(/)
    expect(src).not.toMatch(/url\(/)
  }
  // Roboto isn't on dev Macs, so a misnamed face would show only on Android, as a layout shift.
  const localNames = (face: CSSFontFaceRule) =>
    [...face.style.getPropertyValue('src').matchAll(/local\(['"]?([^'")]+)/g)].map((m) => m[1])
  expect(
    faces
      .filter((face) => familyOf(face) === 'DM Sans Fallback Roboto')
      .map((face) => [face.style.getPropertyValue('font-weight'), localNames(face)]),
  ).toEqual([
    ['', ['Roboto', 'Roboto Regular', 'Roboto-Regular']],
    ['600 700', ['Roboto Bold', 'Roboto-Bold']],
  ])
  styled('index.html')
  const text = document.querySelector('main p')
  assert(text)
  expect(familiesIn(getComputedStyle(text).fontFamily).slice(0, 3)).toEqual([
    'DM Sans Variable',
    ...fallbacks,
  ])
})

test("the FAQ's row of end frames has one column per card, so no column stays empty", () => {
  const style = document.createElement('style')
  style.textContent = builtCss()
  document.head.replaceChildren(style)
  assert(style.sheet)
  const ends = [...style.sheet.cssRules].find(
    (r) => r instanceof CSSStyleRule && r.selectorText.replaceAll(' ', '') === '.qa.aside>.ends',
  )
  assert(ends instanceof CSSStyleRule)
  const cards = parse(site.counted, 'faq/index.html').querySelectorAll('.qa.aside > .ends img')
  expect(cards.length).toBeGreaterThan(0)
  expect(ends.style.gridTemplateColumns).toMatch(new RegExp(`^repeat\\(${cards.length},`))
})

test("under reduced motion, or with no script, the home page's wrap shows its first card still", () => {
  const style = document.createElement('style')
  style.textContent = builtCss()
  document.head.replaceChildren(style)
  // Every rule that animates the cards, with the media conditions it sits under.
  const animating: string[][] = []
  const walk = (rules: CSSRuleList, media: string[]) => {
    for (const rule of rules) {
      if (rule instanceof CSSMediaRule) walk(rule.cssRules, [...media, rule.conditionText])
      else if (
        rule instanceof CSSStyleRule &&
        /\.phone|data-cycles/.test(rule.selectorText) &&
        (rule.style.animation || rule.style.animationName)
      )
        animating.push(media.map((m) => m.replaceAll(' ', '')))
    }
  }
  assert(style.sheet)
  walk(style.sheet.cssRules, [])
  expect(animating.length).toBeGreaterThan(0)
  for (const media of animating)
    expect(
      media.some(
        (m) =>
          m.includes('(prefers-reduced-motion:no-preference)') && m.includes('(scripting:enabled)'),
      ),
    ).toBe(true)
  document.body.replaceChildren(...parse(site.counted, 'index.html').body.childNodes)
  const opacity = [...document.querySelectorAll('[data-cycles] img')].map(
    (img) => getComputedStyle(img).opacity,
  )
  expect(opacity).toEqual(['1', '0', '0', '0', '0'])
})

test.each(['faq/index.html', 'privacy/index.html', ...guides])(
  "%s sets Make your wrap in the hero's actions row, so the hero grid doesn't stretch it",
  (file) => {
    const hero = parse(site.counted, file).querySelector('.doc-hero')
    expect(hero?.querySelector(':scope > .button')).toBeNull()
    expect(hero?.querySelector(':scope > .doc-hero-actions > .button')?.textContent).toBe(
      'Make your wrap',
    )
  },
)

test.each(['faq/index.html', 'privacy/index.html', ...guides])(
  '%s loads no React and under 2 kB of JS',
  (file) => {
    const scripts = staticScripts(site.counted, file)
    expect(hasReact(scripts)).toBe(false)
    expect(gzipKb(scripts)).toBeGreaterThan(0)
    expect(gzipKb(scripts)).toBeLessThan(2)
  },
)

test("the home page's JS, Astro's inline island loader included, stays within 82.0 kB", () => {
  const inline = [...parse(site.counted, 'index.html').querySelectorAll('script:not([src])')]
  const inlineKb = inline.reduce((sum, el) => sum + gzipSync(el.textContent ?? '').length, 0) / 1000
  expect(inlineKb).toBeGreaterThan(0)
  expect(gzipKb(staticScripts(site.counted, 'index.html')) + inlineKb).toBeLessThanOrEqual(82.0)
})

const shipped = (file: string) => [...staticScripts(site.counted, file).values()].join('')

test.each(pages)('%s counts the visit', (file) => {
  expect(shipped(file)).toContain(TEST_UMAMI_ID)
})

test('the privacy page runs the opt-out script', () => {
  expect(shipped('privacy/index.html')).toContain(optOutIds.box)
})

const builtCss = (dir = site.counted) => {
  const assets = join(dir, '_astro')
  return readdirSync(assets)
    .filter((file) => file.endsWith('.css'))
    .map((file) => readFileSync(join(assets, file), 'utf8'))
    .join('')
}

test("the built CSS is lowered for Vite's default browser targets, as before Astro", () => {
  // Lightning CSS lowers color-scheme (global.css :root) with this variable for Safari before 17.5; an 'esnext' build leaves it out.
  expect(builtCss()).toContain('--lightningcss-light:initial')
})

test('the built CSS draws every surface flat, with no gradients or shadows', () => {
  expect(builtCss()).not.toMatch(/gradient\(|shadow/)
})

const underline = (file: string, selector: string, hovered: boolean) => {
  const style = document.createElement('style')
  // jsdom can't hover, so a class stands in for :hover.
  style.textContent = builtCss().replaceAll(':hover', '.hover-probe')
  document.head.replaceChildren(style)
  document.body.replaceChildren(...parse(site.counted, file).body.childNodes)
  const link = document.querySelector(selector)
  if (!link) throw new Error(`${file} has no ${selector}`)
  link.classList.toggle('hover-probe', hovered)
  const { textDecorationLine, textDecorationColor } = getComputedStyle(link)
  return textDecorationLine === 'underline' && textDecorationColor !== 'rgba(0, 0, 0, 0)'
}

test.each(['file', 'github', 'gitlab', 'hackernews', 'bluesky', 'umami'])(
  'with counting on, picking %s on the Privacy page lights its servers in the connect-src list, and always the page counter',
  (value) => {
    const style = document.createElement('style')
    style.textContent = builtCss()
    document.head.replaceChildren(style)
    document.body.replaceChildren(...parse(site.counted, 'privacy/index.html').body.childNodes)
    const radio = document.querySelector<HTMLInputElement>(`.leaves input[value="${value}"]`)
    assert(radio)
    radio.checked = true
    const lit = (row: string) => {
      const li = document.querySelector(`.connect .${row}`)
      assert(li, row)
      return getComputedStyle(li).backgroundColor === 'rgb(111, 242, 176)'
    }
    expect(lit('umami')).toBe(true)
    for (const row of ['github', 'gitlab', 'hackernews', 'bluesky'])
      expect(lit(row), row).toBe(row === value)
  },
)

// jsdom lays pages out at 1024 px, so these read the rules from 900 px up.
const styled = (file: string) => {
  const style = document.createElement('style')
  style.textContent = builtCss()
  document.head.replaceChildren(style)
  document.body.replaceChildren(...parse(site.counted, file).body.childNodes)
}

test("the Bluesky guide's six answers run two to a column, and no columns section of three or fewer does", () => {
  const rows = guides.flatMap((file) => {
    styled(file)
    return [...document.querySelectorAll('.qa.columns > div')].map((div) => ({
      file,
      answers: div.querySelectorAll(':scope > h3').length,
      rows: getComputedStyle(div).gridTemplateRows,
    }))
  })
  expect(rows).toContainEqual({
    file: 'how-to/bluesky/index.html',
    answers: 6,
    rows: 'auto auto auto 1fr',
  })
  const fewer = rows.filter((r) => r.answers <= 3)
  expect(fewer.length).toBeGreaterThan(0)
  for (const r of fewer) expect(r.rows, `${r.file} (${r.answers})`).not.toBe('auto auto auto 1fr')
})

test.each(pages)(
  '%s dims no heading, paragraph or list item with a scroll reveal, outside the hero entrance',
  (file) => {
    styled(file)
    const revealed = [...document.querySelectorAll('main :is(h2, h3, p, li)')]
      .filter((el) => !el.closest('.hero, .doc-hero'))
      .filter((el) => getComputedStyle(el).animationName.includes('rise-from-dim'))
      .map((el) => el.textContent?.slice(0, 40))
    expect(revealed).toEqual([])
  },
)

test("the home page's figures and card strips still rise in as they scroll into view", () => {
  styled('index.html')
  const rising = [...document.querySelectorAll('.chapter :is(figure, .hold-cards)')].filter((el) =>
    getComputedStyle(el).animationName.includes('rise-from-dim'),
  )
  expect(rising.length).toBeGreaterThan(0)
})

test('How it works keeps its visible list numbers, which keep the list a list in Safari', () => {
  styled('index.html')
  const steps = document.querySelector('.steps')
  assert(steps)
  expect(getComputedStyle(steps).listStyleType).not.toBe('none')
  const items = steps.querySelectorAll(':scope > li')
  expect(items).toHaveLength(3)
  for (const step of items) {
    expect(getComputedStyle(step).listStyleType).not.toBe('none')
    expect(getComputedStyle(step).display).toBe('list-item')
  }
})

test("the Privacy page's lookups are one section in two columns, each source's part kept whole", () => {
  styled('privacy/index.html')
  const body = [...document.querySelectorAll('.qa > h2')].find(
    (h) => h.textContent === 'Lookups',
  )?.nextElementSibling
  assert(body)
  expect(getComputedStyle(body).columnCount).toBe('2')
  const parts = [...body.querySelectorAll(':scope > .lookup')]
  expect(parts.map((part) => part.querySelector('h3')?.textContent)).toEqual([
    'GitHub',
    'GitLab',
    'Hacker News',
    'Bluesky',
  ])
  for (const part of parts) expect(getComputedStyle(part).breakInside).toBe('avoid')
})

test("the home page's links in running text are underlined at rest, as links", () => {
  for (const selector of ['.privacy a', '.file-hint a', '.guides p a', '.promise p a'])
    expect(underline('index.html', selector, false), selector).toBe(true)
})

test.each(['faq/index.html', 'privacy/index.html', ...guides])(
  '%s underlines a link in its text on hover, and only then',
  (file) => {
    expect(underline(file, 'main .qa p a', false)).toBe(false)
    expect(underline(file, 'main .qa p a', true)).toBe(true)
  },
)

test('without scripts, the privacy page hides the box and says visits are not counted', () => {
  const noscript = parse(site.counted, 'privacy/index.html').querySelector('noscript')
  expect(noscript?.textContent).toContain('your visits are never counted')
  expect(builtCss()).toContain(
    `@media (scripting:none){#${optOutIds.choice},#${optOutIds.status}{display:none}`,
  )
})
