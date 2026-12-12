'use client'

import { useEffect, useState } from 'react'
import { siteLogoPath } from './shared'

const books = [
  { id: 'book-violet', x: 13, y: 0, tilt: -16, color: '#bba3ff', side: 1 },
  { id: 'book-teal', x: -16, y: 0.5, tilt: 0, color: '#56c8b4', side: -1 },
  { id: 'book-mint', x: -2.5, y: -3.5, tilt: 0, color: '#91f4d9', side: 1 }
]
const duration = 1540
const clamp = (n: number) => Math.max(0, Math.min(1, n))
function ease(n: number) {
  const t = clamp(n)
  return t * t * (3 - 2 * t)
}

// Project the free edge around the spine. The sheet arches as it crosses
// the binding, carrying its printed lines along the same curve.
function Leaf({ turn, color, cover = false }: { turn: number; color: string; cover?: boolean }) {
  const angle = turn * Math.PI
  const width = (cover ? 23 : 21) * Math.cos(angle)
  const height = cover ? 16 : 14
  const lift = Math.sin(angle) * (cover ? 3 : 8)
  const curve = (y: number) =>
    `M0 ${y} Q${width * 0.48 + lift * 0.46} ${y - 4 - lift} ${width} ${y - 1 - lift * 0.6}`
  return (
    <g strokeLinejoin="round">
      <path
        d={`${curve(-height)} v${height * 2} Q${width * 0.48 + lift * 0.46} ${height - 4 - lift} 0 ${height}Z`}
        fill={color}
        stroke={cover ? '#09282b' : '#749b94'}
        strokeWidth={cover ? 1.3 : 0.55}
      />
      {!cover && (
        <g fill="none" stroke="#416962" strokeWidth="1" opacity={Math.abs(Math.cos(angle)) * 0.65}>
          <path d={[-7, -3, 1, 5, 9].map(curve).join(' ')} transform="scale(.8 1)" />
        </g>
      )}
    </g>
  )
}

function FlyingBook({ index, time }: { index: number; time: number }) {
  const book = books[index]
  const { side, color } = book
  const lift = ease(time / 280)
  const open = ease((time - 155) / 225)
  const close = ease((time - 940) / 180)
  const toss = clamp((time - 1110) / 205)
  const bounce = clamp((time - 1315) / (duration - 1315))
  const x = book.x * (1 - lift) + side * (25 * toss - 16 * bounce)
  const y =
    book.y * (1 - lift) -
    1.5 * lift -
    4 * Math.sin(lift * Math.PI) -
    5 * Math.sin(toss * Math.PI) -
    5 * toss -
    9 * bounce +
    70 * bounce * bounce
  const rotation =
    book.tilt * (1 - lift) + side * (4 * open - 16 * close + 75 * toss - 112 * bounce)
  const scale = 0.86 + 0.24 * lift - 0.52 * close
  const fade = ease((time - 125) / 80)
  const spread = open - close
  return (
    <>
      <g transform={`translate(${x} ${y}) rotate(${rotation})`}>
        {fade < 1 && (
          <g opacity={1 - fade} transform={`rotate(${-book.tilt})`}>
            <use href={siteLogoPath + '#' + book.id} x={-24 - book.x} y={-24 - book.y} />
          </g>
        )}
        {fade > 0 && (
          <g opacity={fade} transform={`scale(${scale}) translate(${11 * (1 - spread)} 0)`}>
            <ellipse
              cx={-11 * (1 - spread)}
              cy="14"
              rx={12 + 11 * spread}
              ry="4"
              fill="#061a21"
              opacity=".35"
            />
            <Leaf turn={1} color={color} cover />
            <Leaf turn={1} color="#f3efcf" />
            <Leaf turn={1 - spread} color={color} cover />
            {spread > 0 && (
              <g opacity={clamp(spread * 3)}>
                <Leaf turn={1 - spread} color="#fff8de" />
                <path d="M-4 -15Q0 -14 4 -15V13Q0 14-4 13Z" fill="#1c3837" opacity=".12" />
              </g>
            )}
            {time >= 380 &&
              time < 940 &&
              [0, 1, 2, 3].map((i) => {
                const turn = clamp((time - 380 - i * 110) / 220)
                return turn > 0 && turn < 1 ? <Leaf key={i} turn={turn} color="#fffef2" /> : null
              })}
            <path d="M0 -15V15" stroke="#133c3c" strokeWidth="1.3" opacity=".5" />
            {spread < 0.18 && (
              <path
                d="M-19 -10H-5M-19 -6H-10M-19 9H-5"
                stroke="#16434a"
                strokeWidth="1.6"
                opacity={1 - spread / 0.18}
              />
            )}
          </g>
        )}
      </g>
      {bounce > 0 && bounce < 0.65 && (
        <g
          transform={`translate(${side * 32} -6) scale(${side} 1)`}
          opacity={1 - bounce / 0.65}
          stroke="#ffe2a9"
          strokeWidth="1.6"
        >
          <path d="M-3 -5l-6 -6M-2 5l-5 6M-2 0h-8" />
        </g>
      )}
    </>
  )
}

export function MissingBooks() {
  const [elapsed, setElapsed] = useState(0)
  useEffect(() => {
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)')
    let frame: number
    function start() {
      cancelAnimationFrame(frame)
      setElapsed(0)
      if (motion.matches) return
      const startAt = performance.now() + 350
      function draw(now: number) {
        const time = Math.max(0, now - startAt)
        setElapsed(time)
        if (time < books.length * duration) frame = requestAnimationFrame(draw)
      }
      frame = requestAnimationFrame(draw)
    }
    start()
    motion.addEventListener('change', start)
    return () => {
      cancelAnimationFrame(frame)
      motion.removeEventListener('change', start)
    }
  }, [])
  const index = Math.floor(elapsed / duration)
  const time = elapsed % duration
  if (index >= books.length) return null
  const shelf = index === books.length - 1 ? 1 - ease((time - 200) / 350) : 1
  return (
    <g transform="translate(258 113) scale(1.6)">
      <clipPath id="missing-interior">
        <circle r="35.5" />
      </clipPath>
      <g clipPath="url(#missing-interior)">
        <g transform="translate(-24 -24)">
          <use href={siteLogoPath + '#shelf'} opacity={shelf} />
          {books.slice(index + 1).map(({ id }) => (
            <use key={id} href={siteLogoPath + '#' + id} />
          ))}
        </g>
        <FlyingBook index={index} time={time} />
      </g>
    </g>
  )
}
