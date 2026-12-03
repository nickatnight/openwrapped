// @vitest-environment jsdom
import { createHash } from 'node:crypto'
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { gzipSync } from 'node:zlib'

import { describe, expect, inject, test } from 'vitest'

import { TEST_UMAMI_ID } from './builtSite.setup'
import { cspFor } from './csp'
import { staticImports } from './modulePreload'
import { optOutIds } from './optOut'
import { holds } from './ui/holds'
import { vendors } from './vendors'
import { handleSources } from './vendors/handles'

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
  { build: 'with an Umami ID', dir: site.counted, id: TEST_UMAMI_ID, promise: 'page counts only' },
  { build: 'without an Umami ID', dir: site.uncounted, id: '', promise: 'no tracking' },
])('the site built $build', ({ dir, id, promise }) => {
  test.each(pages)('%s ships its header and footer as HTML, true to the build', (file) => {
    const body = parse(dir, file).body
    expect(body.querySelector('header nav[aria-label="Site"]')).not.toBeNull()
    expect(body.querySelector('footer')?.textContent).toContain(
      `No accounts, no cookies, ${promise}.`,
    )
  })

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
// The video track's tkhd box ends with its width and height, each 16.16 fixed point.
const mp4Size = (file: Buffer) => {
  const at = file.indexOf('tkhd', 0, 'latin1')
  if (at < 4) throw new Error('no tkhd box')
  const end = at - 4 + file.readUInt32BE(at - 4)
  return [file.readUInt32BE(end - 8) >>> 16, file.readUInt32BE(end - 4) >>> 16]
}

test('the home headline plays the sample wrap loop, muted, poster first, and with no source under reduced motion', () => {
  const h1 = parse(site.counted, 'index.html').querySelector('h1')
  expect(h1?.textContent).toBe('Your 2026, wrapped.')
  const video = h1?.querySelector('video')
  expect(
    ['autoplay', 'muted', 'loop', 'playsinline'].filter((a) => video?.hasAttribute(a)),
  ).toEqual(['autoplay', 'muted', 'loop', 'playsinline'])
  expect(video?.getAttribute('poster')).toBe('/samples/hero.webp')
  expect([video?.getAttribute('width'), video?.getAttribute('height')]).toEqual(['480', '270'])
  const sources = video?.querySelectorAll('source') ?? []
  expect(sources).toHaveLength(1)
  expect(sources[0]?.getAttribute('src')).toBe('/samples/hero.mp4')
  expect(sources[0]?.getAttribute('media')).toBe('(prefers-reduced-motion: no-preference)')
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

// Showcase cards other than Netflix's render only once picked, so the built page can't show them; check them on disk.
test('every showcase picture on the home page ships with the site as a 432x768 card', () => {
  const pictures = holds().flatMap((h) => h.pictures.map(([src]) => src))
  expect(pictures.length).toBeGreaterThanOrEqual(holds().length)
  for (const src of pictures)
    expect(webpSize(readFileSync(join(site.counted, src)))).toEqual([432, 768])
})

test.each(pages)(
  '%s gives its looping clips one pause control, with the script that drives it (WCAG 2.2.2)',
  (file) => {
    const doc = parse(site.counted, file)
    const loops = doc.querySelectorAll('video[loop]')
    const controls = [...doc.querySelectorAll('button[data-pauses-loops]')]
    expect(controls.map((b) => b.textContent)).toEqual(
      loops.length ? ['Pause the clipPlay the clip'] : [],
    )
    if (loops.length)
      expect(
        [...staticScripts(site.counted, file).values()].some(
          (code) => code.includes('video[loop]') && code.includes('data-pauses-loops'),
        ),
      ).toBe(true)
  },
)

test('the home hero loop ships within its 300 kB budget at 480x270, with a poster the size of the clip', () => {
  const clip = readFileSync(join(site.counted, 'samples/hero.mp4'))
  expect(clip.length).toBeLessThanOrEqual(300_000)
  expect(mp4Size(clip)).toEqual([480, 270])
  expect(webpSize(readFileSync(join(site.counted, 'samples/hero.webp')))).toEqual([480, 270])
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

test("the home page's JS, Astro's inline island loader included, stays within 91.1 kB", () => {
  const inline = [...parse(site.counted, 'index.html').querySelectorAll('script:not([src])')]
  const inlineKb = inline.reduce((sum, el) => sum + gzipSync(el.textContent ?? '').length, 0) / 1000
  expect(inlineKb).toBeGreaterThan(0)
  expect(gzipKb(staticScripts(site.counted, 'index.html')) + inlineKb).toBeLessThanOrEqual(91.1)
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
  // Lightning CSS lowers color-scheme (index.css :root) with this variable for Safari before 17.5; an 'esnext' build leaves it out.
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

test("the home page's guide links are underlined at rest, as links", () => {
  expect(underline('index.html', '.chips a', false)).toBe(true)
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
