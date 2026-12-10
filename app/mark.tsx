'use client'

import { useState, type CSSProperties } from 'react'
import { brands } from './brands'
import type { Entry } from './shared'

const shades = ['#77d7ca', '#ffbb78', '#a1baff', '#cea4ff', '#f99db3']

export function Mark({ row }: { row: Pick<Entry, 'name' | 'url' | 'icon'> }) {
  const [failed, setFailed] = useState<string>()
  const brand = new URL(row.url).hostname.replace(/^www\./, '').split('.')[0]
  if (brands.has(brand))
    return (
      <svg aria-hidden="true" className="brand">
        <use href={'/brands.svg#' + brand} />
      </svg>
    )
  if (row.icon && row.icon !== failed)
    return (
      <img
        className="brand favicon"
        width={32}
        height={32}
        decoding="async"
        loading="lazy"
        alt=""
        src={'/favicons/' + row.icon + '.webp'}
        ref={(image) => {
          // A cached failure can fire before React attaches the error listener.
          if (image?.complete && !image.naturalWidth) setFailed(row.icon)
        }}
        onError={() => setFailed(row.icon)}
      />
    )
  const tint = shades[brand.charCodeAt(0) % shades.length]
  return (
    <span className="initial" style={{ '--letter': tint } as CSSProperties} aria-hidden="true">
      {Array.from(row.name.trim())[0]?.toUpperCase()}
    </span>
  )
}
