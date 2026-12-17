'use client'

import { useState, type CSSProperties } from 'react'
import { brands } from '../../shared/brands'
import { brandSpritePath, origin, siteLogoPath, type Entry } from './shared'

const brandClasses = 'flex-none size-[32px] max-700:[.list_&]:size-[23px]'

const shades = ['#77d7ca', '#ffbb78', '#a1baff', '#cea4ff', '#f99db3']

export function Mark({
  row,
  local = false
}: {
  local?: boolean
  row: Pick<Entry, 'name' | 'url'>
}) {
  const [failed, setFailed] = useState<string>()
  const { hostname: host, origin: publisher } = new URL(row.url)
  const brand = host.replace(/^www\./, '').split('.')[0]
  if (publisher !== origin && brands.has(brand))
    return (
      <svg aria-hidden="true" className={`brand ${brandClasses}`}>
        <use href={brandSpritePath + '#' + brand} />
      </svg>
    )
  const src = publisher === origin ? siteLogoPath : '/site-icon/' + host
  if (!local && src !== failed)
    return (
      <img
        className={`brand favicon [.brand&]:object-contain [.brand&]:rounded-[7px] ${brandClasses}`}
        width={32}
        height={32}
        decoding="async"
        loading="lazy"
        alt=""
        src={src}
        ref={(image) => {
          // A cached failure can fire before React attaches the error listener.
          if (image?.complete && !image.naturalWidth) setFailed(src)
        }}
        onError={() => setFailed(src)}
      />
    )
  const tint = shades[brand.charCodeAt(0) % shades.length]
  return (
    <span
      className="initial flex-none grid place-items-center text-[18px] font-[650]
        [background:color-mix(in_srgb,var(--letter)_11%,var(--slate-2))] rounded-[9px] text-(--letter) size-[32px]
        max-700:[.list_&]:size-[23px] @max-[680px]:[.emblem_&]:text-[30px]"
      style={{ '--letter': tint } as CSSProperties}
      aria-hidden="true"
    >
      {Array.from(row.name.trim())[0]?.toUpperCase()}
    </span>
  )
}
