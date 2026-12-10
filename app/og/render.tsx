import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { ImageResponse } from 'next/og'
import sharp from 'sharp'
import type { SocialCard } from '../social'

const root = process.cwd()
const fonts = [
  {
    name: 'Inter',
    weight: 500 as const,
    data: readFileSync(
      join(root, 'node_modules/@fontsource/inter/files/inter-latin-500-normal.woff')
    )
  },
  {
    name: 'Inter',
    weight: 700 as const,
    data: readFileSync(
      join(root, 'node_modules/@fontsource/inter/files/inter-latin-700-normal.woff')
    )
  }
]
const brandIcons = new Map(
  Array.from(
    readFileSync(join(root, 'public/brands.svg'), 'utf8').matchAll(
      /<symbol id="([^"]+)"[^>]*>(.*?)<\/symbol>/gs
    ),
    ([, id, paths]) => [id, paths]
  )
)
const glyphs: Record<string, string> = {
  archive: 'M2 7 16 1l14 6-14 6z M2 15l14 6 14-6 M2 23l14 6 14-6',
  saved: 'M7 3h18v26l-9-6-9 6z',
  interactive: 'M9 8 1 16l8 8 M23 8l8 8-8 8 M19 4l-6 24',
  courses: 'M1 10l15-7 15 7-15 7z M6 13v9q10 8 20 0v-9 M30 11v12',
  interview: 'M3 4h26v19H14l-8 6v-6H3z M9 11h14 M9 16h9',
  devops: 'M4 6l10 10L4 26 M17 25h12',
  network: 'M11 2h10v8H11z M16 10v6 M6 21v-5h20v5 M1 21h10v8H1z M21 21h10v8H21z',
  security: 'M16 2 4 7v7q0 10 12 16 12-6 12-16V7z M10 15l4 4 8-8',
  games: 'M10 7h12q6 0 8 15t-10-1h-8Q0 37 2 22T10 7Z M7 14h6 M10 11v6 M21 16h.2 M25 12h.2',
  university: 'M2 10l14-8 14 8z M6 14v10 M13 14v10 M19 14v10 M26 14v10 M2 29h28',
  'practice-projects': 'M2 6h11l3 4h14v17H2z M12 15l-4 4 4 4 M20 15l4 4-4 4',
  'articles-research': 'M5 3h22v26H5z M10 9h12 M10 15h12 M10 21h7'
}
const colors: Record<string, string> = {
  interactive: '#89d9ff',
  courses: '#c3a7ff',
  interview: '#ffbf85',
  devops: '#8fe6bb',
  network: '#9fb8ff',
  security: '#ff969e',
  games: '#f7a4d7',
  university: '#ffda80',
  'practice-projects': '#a8defa',
  'articles-research': '#c6e7a2'
}
function svg(
  width: number,
  height: number,
  content: string,
  viewBox = '0 0 ' + width + ' ' + height
) {
  return (
    'data:image/svg+xml;base64,' +
    Buffer.from(
      `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="${viewBox}">${content}</svg>`
    ).toString('base64')
  )
}

async function logo(card: SocialCard) {
  if (!card.host) return
  const paths = brandIcons.get(card.host.split('.')[0])
  if (paths) return svg(96, 96, paths, '0 0 24 24')
  if (card.icon) {
    try {
      const icon = sharp(join(root, 'public/favicons', card.icon + '.webp'))
      // Give dark, transparent marks a light surface without washing out white logos.
      const pixels = await icon.clone().ensureAlpha().raw().toBuffer()
      let brightness = 0,
        weight = 0
      for (let i = 0; i < pixels.length; i += 4) {
        const alpha = pixels[i + 3]
        brightness += (0.21 * pixels[i] + 0.72 * pixels[i + 1] + 0.07 * pixels[i + 2]) * alpha
        weight += alpha
      }
      if (brightness < 95 * weight) icon.flatten({ background: '#f4f6f8' })
      const png = await icon.png().toBuffer()
      return 'data:image/png;base64,' + png.toString('base64')
    } catch {
      /* Use the category symbol if the snapshot is unavailable. */
    }
  }
}

// The three floating planes echo the stacked layers in the site mark.
function stack(accent: string) {
  const plane =
    'M 40 153 Q 20 142 40 131 L 200 45 Q 220 34 240 45 L 400 131 Q 420 142 400 153 L 240 239 Q 220 250 200 239 Z'
  return svg(
    440,
    420,
    `
    <defs>
      <linearGradient id="face" x1="0" y1="0" x2="0.8" y2="1">
        <stop stop-color="${accent}" stop-opacity=".42"/><stop offset="1" stop-color="${accent}" stop-opacity=".04"/>
      </linearGradient>
      <linearGradient id="edge"><stop stop-color="${accent}" stop-opacity=".2"/><stop offset=".5" stop-color="${accent}"/><stop offset="1" stop-color="${accent}" stop-opacity=".2"/></linearGradient>
    </defs>
    ${[134, 67, 0]
      .map(
        (y, i) => `<g transform="translate(0 ${y})" stroke-linejoin="round">
      <path d="${plane}" transform="translate(0 12)" fill="#122025" stroke="${accent}" stroke-width="2" stroke-opacity=".35"/>
      <path d="${plane}" transform="translate(0 7)" fill="url(#edge)" stroke="url(#edge)" stroke-width="10"/>
      <path d="${plane}" fill="#12191e" stroke="${accent}" stroke-width="2"/>
      <path d="${plane}" fill="url(#face)" opacity="${0.45 + i * 0.25}"/>
      <path d="M66 142 220 60 374 142 220 224Z" fill="none" stroke="${accent}" stroke-opacity=".45" stroke-dasharray="4 7"/>
      <circle cx="220" cy="224" r="4" fill="${accent}"/>
    </g>`
      )
      .join('')}
    <circle cx="220" cy="138" r="78" stroke="${accent}" stroke-opacity=".4" fill="#12161d" stroke-width="2"/>
    <circle cx="220" cy="138" r="70" fill="none" stroke="${accent}" stroke-opacity=".15"/>
  `
  )
}

export async function renderCard(card: SocialCard) {
  const accent = colors[card.category ?? ''] ?? '#86ead4'
  const glyph = glyphs[card.saved ? 'saved' : (card.category ?? 'archive')] ?? glyphs.archive
  const image = await logo(card)
  const size =
    card.title.length > 54 ? 42 : card.title.length > 35 ? 51 : card.title.length > 27 ? 62 : 76
  const illustration = stack(accent)
  return new ImageResponse(
    <div
      style={{
        display: 'flex',
        position: 'relative',
        width: 1200,
        height: 630,
        background: '#101215',
        fontFamily: 'Inter',
        fontWeight: 500,
        color: '#f4f6f8',
        flexDirection: 'column',
        padding: '52px 64px 42px'
      }}
    >
      <div
        style={{
          display: 'flex',
          position: 'absolute',
          right: -30,
          top: -75,
          width: 660,
          height: 740,
          backgroundImage: `radial-gradient(ellipse at center, ${accent}32, transparent 69%)`
        }}
      />
      <div
        style={{
          display: 'flex',
          position: 'absolute',
          right: 20,
          top: 25,
          width: 456,
          height: 480,
          backgroundImage:
            'url(' +
            svg(24, 24, `<circle cx="12" cy="12" r="1.3" fill="${accent}" fill-opacity=".22"/>`) +
            ')',
          backgroundSize: '24px 24px'
        }}
      />
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          fontSize: 30,
          fontWeight: 700,
          letterSpacing: -1
        }}
      >
        <svg
          width="40"
          height="40"
          viewBox="0 0 32 32"
          fill="none"
          stroke="#86ead4"
          strokeWidth="2.5"
          strokeLinejoin="round"
          strokeLinecap="round"
        >
          <path d="M2 9 16 2l14 7-14 7z" fill="#86ead4" />
          <path d="m2 16 14 7 14-7M2 23l14 7 14-7" />
        </svg>
        <span style={{ marginLeft: 16 }}>CS Resources</span>
      </div>
      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          width: 660,
          height: 426,
          justifyContent: 'center'
        }}
      >
        <div
          style={{
            color: accent,
            fontSize: 21,
            fontWeight: 700,
            letterSpacing: 3,
            textTransform: 'uppercase',
            display: 'block',
            lineClamp: 1
          }}
        >
          {card.label}
        </div>
        <div
          style={{
            fontSize: size,
            fontWeight: 700,
            lineHeight: 1.06,
            letterSpacing: -size * 0.045,
            marginTop: 18,
            display: 'block',
            lineClamp: 3,
            wordBreak: 'break-word'
          }}
        >
          {card.title}
        </div>
        <div
          style={{
            fontSize: 28,
            lineHeight: 1.35,
            color: '#bac1cc',
            marginTop: 22,
            display: 'block',
            lineClamp: 3,
            wordBreak: 'break-word'
          }}
        >
          {card.description}
        </div>
      </div>
      <div
        style={{
          display: 'flex',
          position: 'absolute',
          right: 36,
          top: 89,
          width: 440,
          height: 420
        }}
      >
        <img src={illustration} width={440} height={420} alt="" />
        <div
          style={{
            display: 'flex',
            position: 'absolute',
            left: 175,
            top: 93,
            width: 90,
            height: 90,
            justifyContent: 'center',
            alignItems: 'center'
          }}
        >
          {image ? (
            <img
              alt=""
              src={image}
              width={80}
              height={80}
              style={{ borderRadius: card.icon ? 12 : 0 }}
            />
          ) : (
            <svg
              width="80"
              height="80"
              viewBox="0 0 32 32"
              fill="none"
              stroke={accent}
              strokeWidth="2.3"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d={glyph} />
            </svg>
          )}
        </div>
      </div>
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          borderTop: '2px solid #30363e',
          height: 70,
          paddingTop: 24,
          fontSize: 25
        }}
      >
        <span style={{ maxWidth: 780, display: 'block', lineClamp: 1 }}>{card.footer}</span>
        <span style={{ color: accent }}>{card.badge}</span>
      </div>
    </div>,
    { width: 1200, height: 630, fonts }
  )
}
