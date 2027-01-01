import { encodeXML as esc } from 'entities'
import { type Operation, requireInput as check } from './operation'
function url(s: string) {
  check(/^https?:\/\/\S+$/i.test(s), 'Use absolute HTTP or HTTPS URLs.')
  const u = new URL(s)
  check(!u.username && !u.password, 'Remove credentials from the URL.')
  return u
}
function ipv6(s: string, mode: string) {
  check(/^[a-f\d:.]+$/i.test(s), 'Enter IPv6 addresses without brackets.')
  const ip = new URL('https://[' + s + ']/').hostname.slice(1, -1)
  if (mode === 'Compressed') return ip
  const [left, right] = ip.split('::')
  const a = left ? left.split(':') : [],
    b = right ? right.split(':') : []
  return [...a, ...Array<string>(8 - a.length - b.length).fill('0'), ...b]
    .map((v) => v.padStart(4, '0'))
    .join(':')
}
export const run: Operation = ({ id, text, other, mode }) => {
  const s = text.trim(),
    lines = s
      .split(/\r?\n/)
      .map((x) => x.trim())
      .filter(Boolean)
  check(lines.length && lines.length <= 5000, 'Enter up to 5000 lines.')
  switch (id) {
    case 'ipv6':
      return lines.map((v) => ipv6(v, mode)).join('\n')
    case 'sitemap': {
      const urls = lines.map(url)
      check(
        urls.every((u) => u.origin === urls[0].origin && !u.hash && u.href.length < 2048),
        'Use the same origin, no fragments and URLs shorter than 2048 characters.'
      )
      return [
        '<?xml version="1.0" encoding="UTF-8"?>',
        '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
        ...urls.map((u) => '  <url><loc>' + esc(u.href) + '</loc></url>'),
        '</urlset>'
      ].join('\n')
    }
    case 'robots':
      check(
        lines.every((v) => /^\/[^\s#]*$/.test(v)),
        'Start paths with a slash and escape special characters.'
      )
      return [
        'User-agent: *',
        ...lines.map((v) => 'Disallow: ' + v),
        ...(other.trim() ? ['Sitemap: ' + url(other.trim()).href] : [])
      ].join('\n')
    case 'web-manifest': {
      const path = other.trim()
      check(
        path.startsWith('/') &&
          new URL(path, 'https://example.com').origin === 'https://example.com',
        'Enter a local path beginning with a slash.'
      )
      return JSON.stringify(
        {
          name: s,
          short_name: Array.from(s).slice(0, 12).join(''),
          start_url: path,
          display: mode,
          background_color: '#111111',
          theme_color: '#111111'
        },
        null,
        2
      )
    }
    case 'open-graph': {
      check(lines.length === 4, 'Enter the four fields on separate lines.')
      const [title, description, page, image] = lines
      return Object.entries({
        title,
        description,
        type: 'website',
        url: url(page).href,
        image: url(image).href
      })
        .map(([k, v]) => '<meta property="og:' + k + '" content="' + esc(v) + '">')
        .join('\n')
    }
    case 'canonical':
      return lines.map((x) => '<link rel="canonical" href="' + esc(url(x).href) + '">').join('\n')
    case 'hreflang':
      return lines
        .map((x) => {
          const [lang, link, ...extra] = x.split(/\s+/)
          check(
            !extra.length && (lang === 'x-default' || Intl.getCanonicalLocales(lang).length),
            'Use a language code and URL on each line.'
          )
          return (
            '<link rel="alternate" hreflang="' + esc(lang) + '" href="' + esc(url(link).href) + '">'
          )
        })
        .join('\n')
    case 'utm': {
      const u = url(s),
        values = other
          .trim()
          .split(/\r?\n/)
          .map((x) => x.trim())
      check(
        values.length === 3 && values.every(Boolean),
        'Enter source, medium and campaign on separate lines.'
      )
      values.forEach((v, i) => {
        u.searchParams.set('utm_' + ['source', 'medium', 'campaign'][i], v)
      })
      return u.href
    }
    case 'srcset': {
      const widths = [...new Set(other.trim().split(/\s+/).map(Number))].sort((a, b) => a - b)
      check(
        s.includes('{w}') &&
          widths.length <= 40 &&
          widths.every((w) => Number.isSafeInteger(w) && w > 0) &&
          s.length < 2048,
        'Include {w} and up to 40 positive widths.'
      )
      return (
        'srcset="' +
        widths
          .map((w) => esc(url(s.replaceAll('{w}', String(w))).href) + ' ' + w + 'w')
          .join(',\n        ') +
        '"'
      )
    }
    case 'preload':
      return lines
        .map(
          (x) =>
            '<link rel="preload" href="' +
            esc(url(x).href) +
            '" as="' +
            mode +
            '"' +
            (['font', 'fetch'].includes(mode) ? ' crossorigin' : '') +
            '>'
        )
        .join('\n')
    case 'url-list': {
      const unique = new Map<string, URL>()
      for (const line of lines) {
        const u = url(line)
        if (mode === 'Drop fragments') u.hash = ''
        unique.set(u.href, u)
      }
      return [...unique.values()]
        .sort((a, b) => a.hostname.localeCompare(b.hostname))
        .map((u) => u.href)
        .join('\n')
    }
    case 'link-list': {
      const entries = lines.map((line) => {
        const i = Math.max(line.lastIndexOf(' '), line.lastIndexOf('\t'))
        check(i > 0, 'Use a title followed by a URL.')
        const title = esc(line.slice(0, i).trim()),
          href = esc(url(line.slice(i + 1)).href)
        return mode === 'HTML'
          ? '  <li><a href="' + href + '">' + title + '</a></li>'
          : '- [' + title.replace(/[\\[\]]/g, '\\$&') + '](<' + href + '>)'
      })
      return mode === 'HTML' ? '<ul>\n' + entries.join('\n') + '\n</ul>' : entries.join('\n')
    }
    default:
      throw Error()
  }
}
