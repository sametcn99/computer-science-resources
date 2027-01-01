'use client'
import { useRef } from 'react'
import { ArrowLeft, ArrowUpRight, Pin, PinOff } from 'lucide-react'
import { countAction, useDeviceOption } from '../discovery/device'
import { enabled } from '../discovery/features'
import { readStart, useStart, toggleChoice, updateStart } from '../start/preferences'
import { box, muted, chip, small } from '../start/ui'
import { tools, type Tool } from './registry'
import Workbench from './workbench'

export default function Directory({ id }: { id?: Tool }) {
  const { value, temporary, invalid } = useStart()
  const visible =
    useDeviceOption('hide-personal', '0', '1') !== '1' &&
    enabled('workspace') &&
    enabled('personalization') &&
    enabled('start')
  const tool = tools.find((row) => row[0] === id)
  const counted = useRef(false)
  function pin(key: Tool, label: string) {
    const active = value.tools.includes(key)
    return (
      visible && (
        <button
          type="button"
          disabled={invalid}
          className={small + ' aria-pressed:text-(--mint-11)'}
          aria-pressed={active}
          aria-label={(active ? 'Unpin ' : 'Pin ') + label}
          title={active ? 'Remove from toolbox' : 'Pin to toolbox'}
          onClick={() => updateStart({ tools: toggleChoice(readStart().value.tools, key) })}
        >
          {active ? <PinOff /> : <Pin />}
        </button>
      )
    )
  }
  return (
    <main className="min-h-dvh w-[min(1040px,92%)] mx-auto pb-16">
      <nav className="flex items-center gap-3 py-5 mb-5">
        <a href="/start" className="font-bold text-lg tracking-tight mr-auto">
          CSBuddy
        </a>
        {tool && (
          <a className={small} href="/tools">
            <ArrowLeft />
            All tools
          </a>
        )}
        <a className={chip} href="/start">
          Start
        </a>
      </nav>
      <p className="uppercase text-xs tracking-widest font-medium text-(--mint-11) mb-3">
        Developer toolbox
      </p>
      <div className="flex gap-2 items-center">
        <h1>{tool?.[1] ?? 'Tools that run in your browser'}</h1>
        {tool && pin(tool[0], tool[1])}
      </div>
      <p className="text-(--soft) max-w-2xl mt-3 mb-7 leading-relaxed">
        {tool ? tool[2] + '. ' : ''}Inputs stay in this tab. Clear or leave the page to discard
        them.
      </p>
      {(temporary || invalid) && (
        <p role="status" className={muted}>
          Tool preferences are unavailable or temporary.
        </p>
      )}
      {id ? (
        <Workbench
          key={id}
          id={id}
          ready={() => {
            if (!counted.current) {
              countAction('start_tool_opened')
              counted.current = true
            }
          }}
        />
      ) : (
        <>
          {visible && (
            <p className={muted + ' mb-4'}>
              Pin your favorites, then enable Developer toolbox in Customize on Start. You can also
              press Ctrl / ⌘ K and type &gt; followed by a tool name.
            </p>
          )}
          <div className="grid grid-cols-3 max-950:grid-cols-2 max-620:grid-cols-1 gap-3">
            {tools.map(([key, name, detail]) => (
              <div className={box + ' flex gap-2 items-start'} key={key}>
                <a
                  className="flex-col! items-start! gap-2 grow hover:text-(--mint-11)"
                  href={'/tools/' + key}
                >
                  <span className="font-semibold text-base">
                    {name} <ArrowUpRight className="inline size-4!" />
                  </span>
                  <span className={muted}>{detail}</span>
                </a>
                {pin(key, name)}
              </div>
            ))}
          </div>
        </>
      )}
    </main>
  )
}
