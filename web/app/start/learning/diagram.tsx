import { useState } from 'react'
import { chip, muted } from '../ui'

const panel = 'rounded-xl bg-(--slate-3) p-4 text-sm space-y-3'
const highlight = 'rounded-lg p-2 text-center text-xs font-mono min-w-0 border border-solid '
const tile = (on: boolean) =>
  highlight +
  (on
    ? 'bg-(--mint-3) border-(--mint-8) text-(--mint-11)'
    : 'bg-(--slate-2) border-(--slate-6) text-(--soft)')
function Tree() {
  const [key, set] = useState(54)
  const leaf = Math.floor((key - 10) / 30)
  return (
    <figure className={panel}>
      <figcaption className="font-semibold">Find one key in a two-level B+ tree</figcaption>
      <label className="flex gap-3 items-center">
        <span className="tabular-nums">Order {key}</span>
        <input
          type="range"
          className="flex-1 min-w-0"
          min={10}
          max={99}
          value={key}
          onChange={(e) => set(+e.target.value)}
          aria-label="Order number"
        />
      </label>
      <div className="mx-auto w-fit font-mono bg-(--slate-2) px-3 py-1 rounded-lg">40　|　70</div>
      <div className="grid grid-cols-3 gap-2">
        {[10, 40, 70].map((n, i) => (
          <span key={n} className={tile(i === leaf)}>
            {n}–{n + 29}
          </span>
        ))}
      </div>
      <p role="status" className={muted}>
        The root directs {key} to leaf {leaf + 1}. This lookup visits two pages in the index.
        Fetching the row may require a separate read.
      </p>
    </figure>
  )
}
function Ring() {
  const [added, toggle] = useState(false)
  const [key, set] = useState(19)
  const nodes = added ? [10, 25, 40, 80] : [10, 40, 80]
  const owner = nodes.find((n) => n >= key) ?? nodes[0]
  function position(n: number) {
    const angle = (n * Math.PI) / 50
    return [100 + 72 * Math.sin(angle), 100 - 72 * Math.cos(angle)]
  }
  const [x, y] = position(key)
  return (
    <figure className={panel}>
      <figcaption className="font-semibold">Route a key clockwise</figcaption>
      <div className="flex flex-wrap items-center gap-3">
        <svg viewBox="0 0 200 200" className="size-44! mx-auto" aria-hidden>
          <circle cx={100} cy={100} r={72} stroke="var(--slate-8)" strokeWidth={4} fill="none" />
          {added && (
            <path
              d="M142.32 41.75 A72 72 0 0 1 172 100"
              fill="none"
              stroke="var(--violet-10)"
              strokeWidth={5}
            />
          )}
          {nodes.map((n) => {
            const [cx, cy] = position(n)
            return (
              <g key={n}>
                <circle
                  cx={cx}
                  cy={cy}
                  r={16}
                  fill={owner === n ? 'var(--mint-9)' : 'var(--slate-6)'}
                />
                <text
                  x={cx}
                  y={cy + 4}
                  fontSize="12"
                  fontWeight="600"
                  textAnchor="middle"
                  fill={owner === n ? '#07271f' : 'var(--slate-12)'}
                >
                  {n}
                </text>
              </g>
            )
          })}
          <line
            x1={100}
            y1={100}
            x2={100 + (x - 100) * 0.73}
            y2={100 + (y - 100) * 0.73}
            stroke="var(--mint-11)"
            strokeWidth={2}
          />
          <circle
            cx={100 + (x - 100) * 0.73}
            cy={100 + (y - 100) * 0.73}
            r={4}
            fill="var(--mint-11)"
          />
        </svg>
        <div className="flex-1 min-w-[min(13rem,100%)] space-y-3">
          <button
            type="button"
            className={chip}
            aria-pressed={added}
            onClick={() => toggle(!added)}
          >
            {added ? 'Remove node 25' : 'Add node 25'}
          </button>
          <label className="block tabular-nums">
            Key position {key}
            <input
              type="range"
              min={0}
              max={99}
              value={key}
              onChange={(e) => set(+e.target.value)}
              className="w-full block mt-2"
            />
          </label>
          <p role="status">
            Key {key} → node {owner}
          </p>
          <p className={muted}>
            {added
              ? 'Only positions 11 through 25 move, from node 40 to node 25.'
              : 'Each key belongs to the first node at or after its position. Wrap around after 99.'}
          </p>
        </div>
      </div>
    </figure>
  )
}
function Pages() {
  const [proc, select] = useState(0)
  const frame = proc === 0 ? 8 : 21
  return (
    <figure className={panel}>
      <figcaption className="font-semibold">
        Translate the same virtual address in two processes
      </figcaption>
      <div className="flex gap-2">
        {['A', 'B'].map((n, i) => (
          <button
            type="button"
            className={chip}
            key={n}
            aria-pressed={proc === i}
            onClick={() => select(i)}
          >
            Process {n}
          </button>
        ))}
      </div>
      <div className="flex gap-2 flex-wrap items-center">
        <span className={tile(false)}>Page 3 + 12</span> →{' '}
        <span className={tile(true)}>Table {proc === 0 ? 'A' : 'B'}</span> →{' '}
        <span className={tile(false)}>Frame {frame} + 12</span>
      </div>
      <p role="status" className={muted}>
        With 4,096-byte pages, virtual address 12,300 maps to physical address {frame * 4096 + 12}.
        The page table chooses the frame. The offset stays at 12 bytes.
      </p>
    </figure>
  )
}
export function Diagram({ id }: { id: string }) {
  if (id === 'database-indexing') return <Tree />
  if (id === 'consistent-hashing') return <Ring />
  if (id === 'virtual-memory') return <Pages />
  return null
}
