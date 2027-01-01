'use client'
import { useState, useRef, useEffect } from 'react'
import {
  ArrowLeft,
  ArrowUpRight,
  Pin,
  Search,
  List,
  LayoutGrid,
  X,
  ShieldCheck,
  Library,
  Layers3,
  Cpu,
  House,
  Rss,
  ChevronRight
} from 'lucide-react'
import { countAction, readOption, useDeviceOption } from '../discovery/device'
import { send } from '../metrics/client'
import { enabled } from '../discovery/features'
import { readStart, useStart, toggleChoice, updateStart } from '../start/preferences'
import { small, muted, chip } from '../start/ui'
import { featurePanel, featureDots } from '../feature-style'
import { Wordmark } from '../wordmark'
import { siteLogoPath } from '../shared'
import { tools, type Tool, type Category } from './registry'
import { ToolIcon, groups } from './catalog'
import Workbench from './workbench'
import { SuggestTool } from './suggest'
import { ToolKeys } from './tool-keys'

import { config } from './config'

type Filter = Category | 'All tools' | 'Pinned' | 'WebAssembly'
const wasmEngines = new Set([
  'graph',
  'wat',
  'duck',
  'syntax',
  'barcode',
  'codecs',
  'sqlite',
  'transpile',
  'archive',
  'media',
  'zstd',
  'postgres',
  'pdf',
  'ocr',
  'typst',
  'video',
  'checksums',
  'photon',
  'raster',
  'jq',
  'brotli',
  'jxl',
  'qoi'
])
const wasm = new Set(
  tools.filter(([id]) => wasmEngines.has(config[id].engine ?? '')).map(([id]) => id)
)

const categoryNames = Object.keys(groups) as Category[]
const layoutButton =
  'size-10 rounded-lg text-(--soft) hover:text-white aria-pressed:bg-(--mint-3) aria-pressed:text-(--mint-9)'
const shortcuts: Tool[] = [
  'json',
  'timestamp',
  'uuid',
  'base64',
  'sql',
  'qr',
  'favicon-pack',
  'jq',
  'pdf-merge',
  'svg-png',
  'json-path',
  'hash-multi',
  'audio-convert',
  'mermaid',
  'mermaid-iframe',
  'mermaid-presentation',
  'file-sql',
  'syntax-tree',
  'traversal',
  'qr-read',
  'image-resize',
  'file-inspect',
  'json-repair',
  'javascript',
  'world-clock',
  'csv-join',
  'regex',
  'color',
  'diff',
  'markdown',
  'csv',
  'yaml',
  'digest',
  'contrast',
  'case',
  'count',
  'url-parts',
  'cron'
]
const ordered = [
  ...shortcuts.map((id) => tools.find((row) => row[0] === id)!),
  ...tools
    .filter((row) => !shortcuts.includes(row[0]))
    .sort((a, b) => a[1].localeCompare(b[1], 'en'))
]
function normalize(text: string) {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
}
export default function Directory({ id }: { id?: Tool }) {
  const { value, temporary, invalid } = useStart()
  const visible =
    useDeviceOption('hide-personal', '0', '1') !== '1' &&
    enabled('workspace') &&
    enabled('personalization') &&
    enabled('start')
  const pins = visible ? value.tools : []
  const tool = tools.find((row) => row[0] === id)
  const opened = useRef<Tool | null>(null)
  const used = useRef<Tool | null>(null)
  const input = useRef<HTMLInputElement>(null)
  const [query, setQuery] = useState('')
  const [filter, select] = useState<Filter>('All tools')
  const [list, compact] = useState(false)
  const [alpha, alphabetical] = useState(false)
  const current = filter === 'Pinned' && !visible ? 'All tools' : filter
  const q = normalize(query)
  const rows = tool
    ? []
    : ordered.filter((row) => {
        if (!q) return true
        const hay = normalize(
          [...row.slice(0, 4), row[5], wasm.has(row[0]) ? 'wasm webassembly' : ''].join(' ')
        )
        return q.split(' ').every((part) => hay.includes(part))
      })
  function matches(row: (typeof tools)[number], name: Filter) {
    if (name === 'Pinned') return pins.includes(row[0])
    if (name === 'WebAssembly') return wasm.has(row[0])
    return name === 'All tools' || row[3] === name
  }
  const results = rows.filter((row) => matches(row, current))
  if (alpha || q)
    results.sort((a, b) => {
      const score = (r: (typeof tools)[number]) =>
        alpha || !q
          ? 0
          : r[0] === q || normalize(r[1]) === q
            ? 3
            : normalize(r[1]).startsWith(q)
              ? 2
              : normalize(r[1]).includes(q)
                ? 1
                : 0
      return score(b) - score(a) || a[1].localeCompare(b[1], 'en')
    })
  useEffect(() => {
    if (id) return
    function key(e: KeyboardEvent) {
      if (
        e.key === '/' &&
        !e.ctrlKey &&
        !e.metaKey &&
        !e.altKey &&
        !(
          e.target instanceof Element &&
          e.target.closest('input, textarea, select, [role=dialog], [contenteditable]')
        )
      ) {
        e.preventDefault()
        input.current?.focus()
      }
    }
    document.addEventListener('keydown', key)
    return () => document.removeEventListener('keydown', key)
  }, [id])
  function pin(key: Tool, label: string) {
    const active = pins.includes(key)
    return (
      visible && (
        <button
          type="button"
          disabled={invalid}
          className="size-10 shrink-0 rounded-xl text-(--soft) hover:text-white hover:bg-(--slate-3) aria-pressed:text-(--mint-9)"
          aria-pressed={active}
          aria-label={(active ? 'Unpin ' : 'Pin ') + label}
          title={active ? 'Unpin ' + label : 'Pin ' + label}
          onClick={() => updateStart({ tools: toggleChoice(readStart().value.tools, key) })}
        >
          {active ? (
            <Pin className="size-[17px]! fill-current" />
          ) : (
            <Pin className="size-[17px]!" />
          )}
        </button>
      )
    )
  }
  function option(name: Filter) {
    const Icon =
      name === 'All tools'
        ? LayoutGrid
        : name === 'Pinned'
          ? Pin
          : name === 'WebAssembly'
            ? Cpu
            : groups[name].icon
    const count = name === 'All tools' ? rows.length : rows.filter((r) => matches(r, name)).length
    return (
      <button
        type="button"
        key={name}
        className="px-3.5 min-h-11 gap-3 rounded-xl text-[15px] max-950:text-sm whitespace-nowrap justify-start! text-(--slate-12) aria-pressed:text-(--mint-9) aria-pressed:bg-(--mint-3) hover:bg-(--slate-3)"
        aria-pressed={current === name}
        onClick={() => {
          select(name)
          if (input.current && input.current.getBoundingClientRect().bottom < 0)
            input.current.scrollIntoView({ block: 'center' })
        }}
      >
        <Icon
          aria-hidden="true"
          style={{
            color:
              name === 'All tools' || name === 'Pinned' || name === 'WebAssembly'
                ? undefined
                : groups[name].color
          }}
        />
        {name}
        <span className="ml-auto text-xs tabular-nums">{count}</span>
      </button>
    )
  }
  const family = id?.split('-')[0]
  const related = tool
    ? ordered
        .filter((row) => row[0] !== id && row[3] === tool[3])
        .sort(
          (a, b) =>
            Number(b[0].split('-')[0] === family) - Number(a[0].split('-')[0] === family) ||
            Number(b[4] === tool[4]) - Number(a[4] === tool[4])
        )
        .slice(0, 8)
    : []
  return (
    <main className="min-h-dvh">
      <div className="max-w-[1640px] p-[0_var(--gap)] mx-auto pb-16">
        <nav
          aria-label="Toolbox"
          className="flex items-center gap-2 max-480:gap-0 min-h-[70px] py-3"
        >
          <a href="/" className="mr-auto gap-2 font-bold text-xl max-440:text-base">
            {/* biome-ignore lint/performance/noImgElement: The brand mark is a small local SVG. */}
            <img width="26" height="30" src={siteLogoPath} alt="" />
            <Wordmark />
          </a>
          <a href="/resources" aria-label="Resources" title="Resources" className={small}>
            <Layers3 />
            <span className="max-700:hidden">Resources</span>
          </a>
          <a href="/rss" aria-label="RSS" title="RSS" className={small}>
            <Rss />
            <span className="max-700:hidden">RSS</span>
          </a>
          <a href="/profile" aria-label="Library" title="Library" className={small}>
            <Library />
            <span className="max-700:hidden">Library</span>
          </a>
          <a href="/start" aria-label="Start" title="Start" className={chip + ' max-440:px-2'}>
            <House />
            <span className="max-440:hidden">Start</span>
          </a>
        </nav>
        {(temporary || invalid) && (
          <p role="status" className={muted}>
            Tool preferences are unavailable or temporary.
          </p>
        )}
        {tool && id ? (
          <>
            <div className="flex flex-wrap gap-2 items-center text-sm text-(--soft) py-3">
              <a href="/tools" className="gap-2 hover:text-(--mint-11)">
                <ArrowLeft />
                All tools
              </a>
              <ChevronRight className="size-4!" />
              {tool[3]}
              <span className="ml-auto flex gap-2 text-xs items-center text-(--mint-9)">
                <ShieldCheck />
                Runs locally
              </span>
            </div>
            <div className="flex gap-4 max-480:gap-2 items-center mt-5 mb-7">
              <ToolIcon id={id} category={tool[3]} large />
              <div className="min-w-0">
                <h1 className="text-[clamp(24px,3vw,38px)]! leading-tight!">{tool[1]}</h1>
                <p className="mt-1.5 text-(--soft)">{tool[2]}</p>
              </div>
              {pin(id, tool[1])}
            </div>
            <Workbench
              key={id}
              id={id}
              ready={() => {
                if (opened.current === id) return
                opened.current = id
                countAction('start_tool_opened')
              }}
              onSuccess={() => {
                // A live preview can render on every edit. Count only the first result per page.
                if (used.current === id) return
                used.current = id
                if (navigator.onLine && readOption('tool-counts', '1') === '1')
                  send('tool_used', { tool: id })
              }}
            />
            <div className="flex flex-wrap gap-x-5 gap-y-2 items-center justify-between text-[13px] text-(--soft) my-5">
              <p>
                Runs locally. Settings are remembered. Inputs stay in this tab unless you save a
                project.
              </p>
              <span className="max-700:hidden">Ctrl / ⌘ + Enter to run</span>
            </div>
            <section aria-labelledby="related-tools" className="mt-10">
              <div className="mb-4 flex flex-wrap gap-2 items-center justify-between">
                <h2 id="related-tools" className="text-lg font-semibold">
                  Related tools
                </h2>
                <SuggestTool related={id} />
              </div>
              <div className="grid grid-cols-4 max-1200:grid-cols-2 max-620:grid-cols-1 gap-3">
                {related.map(([k, name, detail, category]) => (
                  <a
                    key={k}
                    className="p-4 items-start! gap-3 min-w-0 wrap-anywhere bg-(--slate-2) rounded-2xl border border-solid border-(--line) hover:border-(--mint-8) hover:bg-(--slate-3) transition-colors"
                    href={'/tools/' + k}
                  >
                    <ToolIcon id={k} category={category} />
                    <span className="min-w-0">
                      <span className="block text-[15px] font-semibold tracking-tight">{name}</span>
                      <span className="block mt-1 text-sm leading-relaxed text-(--soft)">
                        {detail}
                      </span>
                    </span>
                    <ArrowUpRight aria-hidden="true" className="ml-auto mt-0.5 text-(--soft)" />
                  </a>
                ))}
              </div>
            </section>
          </>
        ) : (
          <div className="grid -ml-(--gap) grid-cols-[var(--side)_minmax(0,1fr)] grid-rows-[auto_1fr] gap-x-(--gap) gap-y-8 max-950:ml-0 max-950:grid-cols-1 max-950:grid-rows-none max-950:gap-y-4">
            <header
              className={
                featurePanel +
                ' @container mt-[34px] px-[clamp(20px,3vw,52px)] py-9 max-950:mt-0 max-620:py-6'
              }
            >
              <div className={featureDots} aria-hidden="true" />
              <h1 className="text-[clamp(30px,5.5cqw,52px)]! tracking-[-.043em]! font-semibold!">
                Developer <span className="text-[#85ebd4]">toolbox</span>
              </h1>
              <p className="text-[#b2c5bf] text-base max-620:text-sm mt-2 mb-6 flex gap-2 items-center">
                <ShieldCheck className="text-(--mint-9)" />
                {tools.length} tools. Inputs are processed locally.
              </p>
              <div className="flex items-center w-[55%] @max-[620px]:w-full max-w-[680px] h-14 gap-3 px-4 rounded-2xl border border-solid border-(--slate-6) bg-(--slate-2) focus-within:border-(--mint-9) focus-within:ring-2 focus-within:ring-(--mint-6)">
                <Search className="text-(--mint-9) size-5!" />
                <input
                  type="search"
                  aria-label="Search tools"
                  ref={input}
                  className="min-w-0 grow h-full text-[16px] outline-none! placeholder:text-(--soft) [&::-webkit-search-cancel-button]:hidden"
                  value={query}
                  placeholder="Search tools, e.g. JSON, QR…"
                  autoComplete="off"
                  spellCheck={false}
                  onChange={(e) => setQuery(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.nativeEvent.isComposing) return
                    if (e.key === 'Escape') {
                      setQuery('')
                      input.current?.blur()
                    }
                    if (e.key === 'Enter' && results[0])
                      window.location.assign('/tools/' + results[0][0])
                  }}
                />
                {query ? (
                  <button
                    type="button"
                    aria-label="Clear search"
                    className="size-9"
                    onClick={() => {
                      setQuery('')
                      input.current?.focus()
                    }}
                  >
                    <X />
                  </button>
                ) : (
                  <kbd className="@max-[620px]:hidden font-mono text-xs text-(--soft) py-1 px-2 border border-solid border-(--slate-6) rounded-md">
                    /
                  </kbd>
                )}
              </div>
              <div className="mt-3 -ml-2">
                <SuggestTool category={current} />
              </div>
              <ToolKeys />
            </header>
            <aside className="col-start-1 row-start-1 row-span-2 min-w-0 [border-right:1px_solid_var(--line)] max-950:row-auto max-950:[border-right:none]">
              <div className="sticky top-0 max-h-dvh overflow-y-auto px-[13px] py-[34px] max-1200:px-[6px] max-950:static max-950:max-h-none max-950:overflow-visible max-950:p-0">
                <h2 className="uppercase font-semibold tracking-[1.3px] text-[11px] text-(--soft) pl-[17px] mb-2 max-950:hidden">
                  Categories
                </h2>
                <fieldset
                  aria-label="Filter by category"
                  className="m-0 border-0 min-w-0 flex flex-col gap-1 max-950:flex-row max-950:overflow-x-auto p-1 max-950:pb-3"
                >
                  {option('All tools')}
                  {visible && option('Pinned')}
                  {option('WebAssembly')}
                  <div className="bg-(--line) h-px my-2 max-950:hidden" />
                  {categoryNames.map(option)}
                </fieldset>
                {visible && (
                  <p className={muted + ' px-4 mt-4 max-950:hidden'}>
                    Pin tools here to use them on Start with the Developer layout.
                  </p>
                )}
              </div>
            </aside>
            <section className="min-w-0">
              <div className="flex items-center gap-2 mb-4 flex-wrap">
                <h2
                  aria-live="polite"
                  className="flex gap-2 items-center text-lg font-semibold tracking-tight mr-auto"
                >
                  {q ? 'Results' : current}
                  <span className="text-sm text-(--soft) font-normal tabular-nums">
                    {results.length}
                  </span>
                </h2>
                <select
                  aria-label="Sort tools"
                  className="bg-(--slate-2) border border-solid border-(--slate-6) text-(--slate-12) px-3 h-10 rounded-xl text-sm max-480:px-1"
                  value={alpha ? 'az' : 'default'}
                  onChange={(e) => alphabetical(e.target.value === 'az')}
                >
                  <option value="default">{q ? 'Best match' : 'Featured'}</option>
                  <option value="az">A–Z</option>
                </select>
                <button
                  type="button"
                  className={layoutButton}
                  title="Card view"
                  aria-label="Card view"
                  aria-pressed={!list}
                  onClick={() => compact(false)}
                >
                  <LayoutGrid />
                </button>
                <button
                  type="button"
                  className={layoutButton}
                  title="List view"
                  aria-label="List view"
                  aria-pressed={list}
                  onClick={() => compact(true)}
                >
                  <List />
                </button>
              </div>
              {!results.length && (
                <div className="text-center py-14 rounded-2xl border border-solid border-(--line)">
                  <p className="mb-4">
                    {current === 'Pinned' && !pins.length
                      ? 'Pin a tool to see it here.'
                      : 'No matching tools. Try a shorter search or another category.'}
                  </p>
                  <div className="flex flex-wrap gap-3 items-center justify-center">
                    <button
                      type="button"
                      className={chip}
                      onClick={() => {
                        select('All tools')
                        setQuery('')
                        input.current?.focus()
                      }}
                    >
                      Show all tools
                    </button>
                    {q && <SuggestTool category={current} />}
                  </div>
                </div>
              )}
              <div
                className={
                  list
                    ? 'grid gap-2'
                    : 'grid grid-cols-[repeat(auto-fill,minmax(min(100%,300px),1fr))] gap-4 max-620:gap-3'
                }
              >
                {results.map(([key, name, detail, category]) => (
                  <div
                    data-tool={key}
                    key={key}
                    className={
                      'relative group rounded-2xl bg-(--slate-2) border border-solid border-(--line) hover:border-(--mint-8) focus-within:border-(--mint-9) hover:bg-(--slate-3) transition-colors ' +
                      (list ? '' : 'min-h-40 max-620:min-h-0')
                    }
                  >
                    <a
                      href={'/tools/' + key}
                      className={
                        'h-full rounded-2xl gap-4 ' +
                        (list
                          ? 'pl-4 pr-14 py-3'
                          : 'p-5 flex-col items-start! max-620:flex-row max-620:pr-14! max-620:p-4')
                      }
                    >
                      <ToolIcon id={key} category={category} />
                      <span
                        className={
                          'min-w-0 ' + (list ? 'flex flex-wrap items-center gap-x-5 gap-y-1' : '')
                        }
                      >
                        <span className="block text-[16px] font-semibold tracking-tight group-hover:text-(--mint-10)">
                          {name}
                          {wasm.has(key) && (
                            <span className="ml-2 align-middle inline-block rounded-md bg-(--mint-3) px-1.5 py-0.5 text-[10px] text-(--mint-9) font-medium tracking-wide">
                              WASM
                            </span>
                          )}
                        </span>
                        <span
                          className={
                            'block leading-relaxed text-(--soft) ' +
                            (list ? 'text-sm' : 'mt-1.5 text-[14px]')
                          }
                        >
                          {detail}
                        </span>
                      </span>
                    </a>
                    <div
                      className={
                        'absolute ' +
                        (list
                          ? 'top-1/2 -translate-y-1/2 right-2'
                          : 'top-4 right-3 max-620:top-3 max-620:right-2')
                      }
                    >
                      {pin(key, name)}
                    </div>
                  </div>
                ))}
              </div>
            </section>
          </div>
        )}
      </div>
    </main>
  )
}
