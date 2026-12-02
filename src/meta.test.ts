// @vitest-environment jsdom
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

import { expect, inject, test } from 'vitest'

const publicPngs = Object.fromEntries(
  Object.entries(
    import.meta.glob<string>('../public/*.png', {
      query: '?inline',
      import: 'default',
      eager: true,
    }),
  ).map(([path, dataUrl]) => [path.replace('../public', ''), dataUrl]),
)

const dist = inject('builtSite').counted
const pages = [
  { file: 'index.html', url: 'https://openwrapped.com/' },
  { file: 'faq/index.html', url: 'https://openwrapped.com/faq/' },
  { file: 'privacy/index.html', url: 'https://openwrapped.com/privacy/' },
  { file: 'how-to/doordash/index.html', url: 'https://openwrapped.com/how-to/doordash/' },
  { file: 'how-to/netflix/index.html', url: 'https://openwrapped.com/how-to/netflix/' },
  { file: 'how-to/uber/index.html', url: 'https://openwrapped.com/how-to/uber/' },
].map((page) => ({ ...page, html: readFileSync(join(dist, page.file), 'utf8') }))

function parse(html: string) {
  const doc = new DOMParser().parseFromString(html, 'text/html')
  const content = (selector: string) => doc.querySelector(selector)?.getAttribute('content')
  return {
    title: doc.title,
    description: content('meta[name="description"]'),
    og: (property: string) => content(`meta[property="og:${property}"]`),
    twitter: (name: string) => content(`meta[name="twitter:${name}"]`),
  }
}

function pngBytes(dataUrl: string) {
  return Uint8Array.from(atob(dataUrl.slice(dataUrl.indexOf(',') + 1)), (c) => c.charCodeAt(0))
}

test.each(pages)(
  '$file carries open graph and twitter card tags that match the page',
  ({ html, url }) => {
    const page = parse(html)

    expect(page.og('type')).toBe('website')
    expect(page.og('site_name')).toBe('OpenWrapped')
    expect(page.og('title')).toBe(page.title)
    expect(page.og('title')).not.toBe(page.og('site_name'))
    expect(page.description).toBeTruthy()
    expect(page.og('description')).toBe(page.description)
    expect(page.og('url')).toBe(url)
    expect(page.og('image')).toBe('https://openwrapped.com/og.png')
    expect(page.og('image:width')).toBe('1200')
    expect(page.og('image:height')).toBe('630')
    expect(page.og('image:alt')).toBeTruthy()
    expect(page.twitter('card')).toBe('summary_large_image')
    expect(page.twitter('image:alt')).toBe(page.og('image:alt'))
  },
)

test.each(pages)("$file's share image is a 1200x630 PNG under 150 kB in public/", ({ html }) => {
  const image = new URL(parse(html).og('image') ?? '')
  expect(image.origin).toBe('https://openwrapped.com')

  const dataUrl = publicPngs[image.pathname]
  expect(dataUrl, `public${image.pathname} is missing`).toBeDefined()
  const bytes = pngBytes(dataUrl ?? '')
  const header = new DataView(bytes.buffer)

  expect(String.fromCharCode(...bytes.slice(1, 4))).toBe('PNG')
  expect(header.getUint32(16)).toBe(1200)
  expect(header.getUint32(20)).toBe(630)
  expect(bytes.length).toBeLessThan(150_000)
})
