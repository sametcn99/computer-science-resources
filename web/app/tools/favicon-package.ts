export type Face = 'web' | 'app' | 'mask'
type Icon = { file: string; size: number; face: Face; rel: 'icon' | 'apple-touch-icon' | 'app' }
const sizes = (n: number) => n + 'x' + n
const png = (n: number): Icon => ({
  file: 'favicon-' + sizes(n) + '.png',
  size: n,
  face: 'web',
  rel: 'icon'
})
export const browserIcons = [16, 32, 48, 64, 96, 128, 256, 512, 1024].map(png)
export const appleIcons = [120, 152, 167, 180].map<Icon>((size) => ({
  file: 'apple-touch-icon' + (size === 180 ? '' : '-' + sizes(size)) + '.png',
  size,
  face: 'app',
  rel: 'apple-touch-icon'
}))
export const appIcons = [false, true].flatMap((mask) =>
  [192, 512].map<Icon>((size) => ({
    file: (mask ? 'maskable-' : 'android-chrome-') + sizes(size) + '.png',
    size,
    face: mask ? 'mask' : 'app',
    rel: 'app'
  }))
)
export const ico = 'favicon.ico',
  svg = 'favicon.svg',
  manifest = 'site.webmanifest'
export const extras = [manifest, 'head.html', 'metadata.ts', 'README.txt']
export const frames = [16, 32, 48]
const names = (rows: Icon[]) => rows.map((r) => r.file)
const desktop = [ico, svg, ...names(browserIcons.filter((r) => [16, 32, 48, 96].includes(r.size)))]
export const presets = {
  Recommended: [
    ...desktop,
    'apple-touch-icon.png',
    ...names(appIcons),
    manifest,
    'head.html',
    'README.txt'
  ],
  Browser: [ico, svg, png(16).file, png(32).file, 'head.html'],
  Apple: [...names(appleIcons), 'head.html'],
  PWA: [...names(appIcons), manifest, 'head.html'],
  All: [ico, svg, ...names(browserIcons), ...names(appleIcons), ...names(appIcons), ...extras],
  None: [] as string[]
}
export type Preset = keyof typeof presets
export const defaults = {
  selected: presets.Recommended,
  custom: '',
  path: '/',
  start: '/',
  short: '',
  theme: '#111827',
  display: 'standalone'
}
export type PackageOptions = typeof defaults
export function extraSizes(value: string) {
  return [...new Set(value.split(/[,\s]+/).filter(Boolean))]
}
function customIcons(value: string) {
  const parts = extraSizes(value)
  if (parts.length > 8) throw Error('Add up to eight extra PNG sizes.')
  return parts.map((v) => {
    const n = Number(v)
    if (!/^\d+$/.test(v) || n < 8 || n > 1024)
      throw Error('Enter whole PNG sizes from 8 to 1024, separated by commas.')
    return png(n)
  })
}
function path(value: string, folder: boolean) {
  const s = value.trim()
  if (
    s.length > 200 ||
    !/^\/(?:[\w.-]+\/)*[\w.-]*$/.test(s) ||
    s.split('/').some((p) => p === '.' || p === '..')
  )
    throw Error(
      'Use a local ' +
        (folder ? 'icon folder such as /blog/icons/' : 'start URL such as /blog/') +
        '.'
    )
  return s + (folder && !s.endsWith('/') ? '/' : '')
}
export function firstLetters(value: string, limit: number) {
  return Array.from(new Intl.Segmenter().segment(value.trim()), (s) => s.segment)
    .slice(0, limit)
    .join('')
}
export function plan(o: PackageOptions, name: string, background: string) {
  const icons = [...browserIcons, ...appleIcons, ...appIcons]
  const selection = new Set(o.selected)
  for (const extra of customIcons(o.custom)) {
    if (!icons.some((r) => r.size === extra.size)) icons.push(extra)
    selection.add(extra.file)
  }
  const raster = icons.filter((r) => selection.has(r.file))
  if (!raster.length && !selection.has(ico) && !selection.has(svg))
    throw Error('Select at least one icon to export.')
  const dir = path(o.path, true)
  const title = name.trim()
  if (!title || title.length > 100 || /[\r\n]/.test(title))
    throw Error('Enter an app name up to 100 characters.')
  if (![o.theme, background].every((v) => /^#[0-9a-f]{6}$/i.test(v)))
    throw Error('Use a six-digit HEX color.')
  const installation: Record<string, string> = {}
  const linkMap: { rel: string; href: string; sizes?: string; type?: string }[] = []
  if (selection.has(ico))
    linkMap.push({ rel: 'icon', href: dir + ico, sizes: frames.map(sizes).join(' ') })
  for (const { file, rel, size } of raster)
    if (rel !== 'app')
      linkMap.push({ rel, href: dir + file, type: 'image/png', sizes: sizes(size) })
  if (selection.has(svg))
    linkMap.push({ rel: 'icon', href: dir + svg, type: 'image/svg+xml', sizes: 'any' })
  const meta: Record<string, unknown> = {}
  const groups: Record<string, unknown> = {}
  for (const [key, role] of [
    ['icon', 'icon'],
    ['apple', 'apple-touch-icon']
  ]) {
    const group = linkMap
      .filter((row) => row.rel === role)
      .map(({ href, type, sizes }) => ({ url: href, type, sizes }))
    if (group.length) groups[key] = group
  }
  if (linkMap.length) meta.icons = groups
  const pwa = raster.filter((r) => r.rel === 'app')
  if (selection.has(manifest)) {
    meta.manifest = dir + manifest
    linkMap.push({ rel: 'manifest', href: dir + manifest })
    installation[manifest] = JSON.stringify(
      {
        name: title,
        short_name: o.short.trim() || firstLetters(title, 12),
        start_url: path(o.start, false),
        display: o.display,
        theme_color: o.theme,
        background_color: background,
        icons: pwa.map((r) => ({
          src: r.file,
          sizes: sizes(r.size),
          type: 'image/png',
          purpose: r.face === 'mask' ? 'maskable' : 'any'
        }))
      },
      null,
      2
    )
  }
  // Paths and color values are validated above. Free-form names only go into JSON.
  const tags = linkMap.map(
    (row) =>
      '<link ' +
      Object.entries(row)
        .map(([k, v]) => k + '="' + v + '"')
        .join(' ') +
      ' />'
  )
  tags.push('<meta name="theme-color" content="' + o.theme + '" />')
  const html = tags.join('\n')
  const next =
    'export const metadata = ' +
    JSON.stringify(meta, null, 2) +
    '\n\nexport const viewport = { themeColor: "' +
    o.theme +
    '" }'
  const readme = [
    'Serve the selected icons' +
      (selection.has(manifest) ? ' and site.webmanifest' : '') +
      ' from ' +
      dir +
      '.',
    'Paste these tags into the HTML head, replacing previous icon links.',
    '',
    html,
    '',
    ...(selection.has('metadata.ts')
      ? [
          'Next.js App Router',
          'Place the assets under public' +
            dir +
            ' and merge metadata.ts into your root layout. Check for conflicting file-based icons.',
          ''
        ]
      : []),
    ...(pwa.length && !selection.has(manifest)
      ? [
          'Add these icons to an existing manifest. Resolve filenames relative to its location.',
          ...pwa.map((r) => r.file + ' (' + (r.face === 'mask' ? 'maskable' : 'any') + ')')
        ]
      : [])
  ].join('\n')
  for (const [file, content] of [
    ['head.html', html],
    ['metadata.ts', next],
    ['README.txt', readme]
  ])
    if (selection.has(file)) installation[file] = content
  const warnings: string[] = []
  if (
    selection.has(manifest) &&
    ![192, 512].every((n) => pwa.some((i) => i.size === n && i.face === 'app'))
  )
    warnings.push('For PWA installs, include both 192 and 512 px Android icons in the manifest.')
  if (pwa.length && !selection.has(manifest))
    warnings.push('Add the Android icons to your own manifest or select site.webmanifest.')
  return {
    raster,
    ico: selection.has(ico),
    svg: selection.has(svg),
    installation,
    html,
    next,
    dir,
    warnings,
    count:
      raster.length +
      Number(selection.has(ico)) +
      Number(selection.has(svg)) +
      Object.keys(installation).length
  }
}
export type Plan = ReturnType<typeof plan>
