import * as Dialog from '@radix-ui/react-dialog'
import * as Toggle from '@radix-ui/react-toggle-group'
import {
  AlignJustify,
  ArrowUpRight,
  CheckCheck,
  Ellipsis,
  Shuffle,
  Info,
  LayoutGrid,
  List,
  Send,
  UserRoundCheck,
  Webhook,
  X
} from 'lucide-react'
import { useLayoutEffect, useRef, useState, type ReactNode, type RefObject } from 'react'
import { RssAgentCard } from '../agent-card'
import { enabled } from '../discovery/features'
import { useDeviceOption, setOption } from '../discovery/device'
import { openFinder } from '../discovery/launcher'
import { usePreferences } from '../store'
import { BrowsingSwitches, Switch } from '../browsing-switches'
import { Invite } from '../discord-preview'
import { Connections } from './connections'
import type { Props as ConnectionProps } from './connection-editor'
import { useReader } from './state'

type Anchor = RefObject<HTMLButtonElement | null>

// Keep the controls in the dialog focus scope even when the sidebar or keyboard
// leaves too little room below the trigger for an anchored panel.
function ToolPanel({
  title,
  anchor,
  children,
  onCloseAutoFocus
}: {
  title: string
  anchor: Anchor
  children: ReactNode
  onCloseAutoFocus?: (event: Event) => void
}) {
  const panel = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    const trigger = anchor.current
    const node = panel.current
    const header = trigger?.closest('.rss-header')
    if (!node || !trigger || !header) return
    function place() {
      const rect = trigger!.getBoundingClientRect()
      const sheet =
        header!.clientWidth < 685 || rect.bottom + 380 > window.innerHeight || rect.top < 0
      node!.dataset.sheet = String(sheet)
      node!.style.top = sheet ? '' : rect.bottom + 8 + 'px'
      node!.style.maxHeight = sheet ? '' : window.innerHeight - rect.bottom - 20 + 'px'
      node!.style.right = sheet
        ? ''
        : Math.max(12, Math.min(window.innerWidth - rect.right, window.innerWidth - 348)) + 'px'
      node!.dataset.compact = String(header!.clientWidth < 830)
    }
    place()
    const observer = new ResizeObserver(place)
    observer.observe(header)
    window.addEventListener('resize', place)
    return () => {
      observer.disconnect()
      window.removeEventListener('resize', place)
    }
  }, [anchor])
  return (
    <>
      <Dialog.Overlay className="fixed inset-0 z-20 bg-black/40 motion-safe:data-[state=open]:animate-overlay-enter" />
      <Dialog.Content
        ref={panel}
        aria-describedby={undefined}
        onCloseAutoFocus={onCloseAutoFocus}
        className="fixed z-21 w-[336px] max-w-full max-h-mobile-dialog overflow-y-auto overscroll-contain rounded-xl border border-solid border-(--slate-6) bg-(--slate-2) p-4 text-[13px] shadow-2xl
      data-[sheet=true]:inset-x-0 data-[sheet=true]:bottom-0 data-[sheet=true]:w-full data-[sheet=true]:rounded-b-none data-[sheet=true]:pb-[max(16px,env(safe-area-inset-bottom))]
      [&_svg]:size-4 [&_button]:min-h-9 [&_button]:rounded-lg [&_button:enabled:hover]:bg-(--slate-4) pointer-coarse:[&_button]:min-h-[44px] max-700:[&_button]:min-h-[44px]
      [&_button:disabled]:cursor-default [&_button:disabled]:opacity-50"
      >
        <div className="mb-2 flex items-center justify-between gap-2">
          <Dialog.Title className="text-base font-semibold">{title}</Dialog.Title>
          <Dialog.Close
            type="button"
            className="w-[44px]"
            aria-label={'Close ' + title.toLowerCase()}
          >
            <X />
          </Dialog.Close>
        </div>
        {children}
      </Dialog.Content>
    </>
  )
}

const layouts = [
  ['grid', 'Grid', LayoutGrid],
  ['list', 'List', List],
  ['compact', 'Compact', AlignJustify]
] as const
export function Display({
  reset,
  storiesAvailable,
  single,
  setInfinite
}: {
  reset: () => void
  storiesAvailable: boolean
  single: boolean
  setInfinite: (value: boolean) => void
}) {
  const { view, setView, infinite } = useReader()
  const { stacked, setStacked } = usePreferences()
  const stories = useDeviceOption('stories') === '1' && !stacked
  const anchor = useRef<HTMLButtonElement>(null)
  const [, label, Icon] = layouts.find(([id]) => id === view) ?? layouts[0]
  return (
    <Dialog.Root>
      <Dialog.Trigger
        type="button"
        ref={anchor}
        aria-label={'Display · ' + label + ' view'}
        title={'Display · ' + label + ' view'}
      >
        <Icon aria-hidden="true" />
        <span className="@max-[830px]:hidden">Display</span>
      </Dialog.Trigger>
      <Dialog.Portal>
        <ToolPanel title="Display" anchor={anchor}>
          <h3 className="mb-2 text-sm font-medium">Layout</h3>
          <Toggle.Root
            type="single"
            aria-label="Layout"
            value={view}
            className="views mb-4 grid grid-cols-3 gap-1 rounded-lg bg-(--slate-3) p-1 text-(--soft) [&_button]:flex-col [&_button]:gap-1 [&_button]:py-2 [&_button[data-state=on]]:bg-(--slate-6) [&_button[data-state=on]]:text-(--slate-12)"
            onValueChange={(v) => {
              if (v === 'grid' || v === 'list' || v === 'compact') setView(v)
            }}
          >
            {layouts.map(([value, title, Glyph]) => (
              <Toggle.Item key={value} value={value} aria-label={title + ' view'}>
                <Glyph aria-hidden="true" />
                {title}
              </Toggle.Item>
            ))}
          </Toggle.Root>
          <h3 className="mb-2 text-sm font-medium">Reading preferences</h3>
          <BrowsingSwitches
            infinite={infinite}
            setInfinite={setInfinite}
            showStack={!single}
            descriptions
          />
          {enabled('stories') && (
            <div className="mt-3">
              {storiesAvailable ? (
                <Switch
                  label="Group duplicate stories"
                  checked={stories}
                  description="Show likely cross-posts together. Applies your content controls and turns off source stacking."
                  onChange={(value) => {
                    if (value) setStacked(false)
                    setOption('stories', value ? '1' : '0')
                    reset()
                  }}
                />
              ) : (
                <p className="text-xs text-(--soft)">
                  Story grouping is available in All and Unread.
                </p>
              )}
            </div>
          )}
        </ToolPanel>
      </Dialog.Portal>
    </Dialog.Root>
  )
}

export type BulkAction = { disabled: boolean; count: number; run: () => void }
function Confirmation({ action }: { action: BulkAction }) {
  return (
    <>
      <p>
        Mark unread posts across {action.count.toLocaleString('en')} matching{' '}
        {action.count === 1 ? 'result' : 'results'} as read?
      </p>
      <p className="mt-2 text-(--soft)">
        This includes posts beyond the current page. You can undo this action.
      </p>
      <div className="mt-4 flex justify-end gap-2 [&_button]:px-3">
        <Dialog.Close type="button">Cancel</Dialog.Close>
        <Dialog.Close
          type="button"
          disabled={action.disabled}
          onClick={action.run}
          className="bg-(--mint-9) font-semibold text-(--slate-1) enabled:hover:bg-(--mint-10)!"
        >
          Mark as read
        </Dialog.Close>
      </div>
    </>
  )
}

const markClasses =
  'rss-mark gap-1.5 rounded-lg px-2 text-[13px] min-h-9 hover:text-(--slate-12) disabled:opacity-50 disabled:cursor-default max-700:min-h-[44px] pointer-coarse:min-h-[44px]'
export function UnreadAction({ action }: { action: BulkAction }) {
  const anchor = useRef<HTMLButtonElement>(null)
  return (
    <Dialog.Root>
      <Dialog.Trigger ref={anchor} type="button" className={markClasses} disabled={action.disabled}>
        <CheckCheck size={16} aria-hidden="true" />
        Mark all as read
      </Dialog.Trigger>
      <Dialog.Portal>
        <ToolPanel
          title="Mark all as read"
          anchor={anchor}
          onCloseAutoFocus={(event) => {
            if (anchor.current?.disabled) {
              event.preventDefault()
              document.getElementById('rss-filters')?.focus()
            }
          }}
        >
          <Confirmation action={action} />
        </ToolPanel>
      </Dialog.Portal>
    </Dialog.Root>
  )
}

export function FeedActions({
  telegram,
  discord,
  connection,
  action
}: {
  telegram?: string
  discord?: string
  connection?: ConnectionProps
  action?: BulkAction
}) {
  const more = useRef<HTMLButtonElement>(null)
  const connect = useRef<HTMLButtonElement>(null)
  const pending = useRef(false)
  const pick = useRef(false)
  const [confirm, setConfirm] = useState(false)
  const cancel = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    if (confirm) cancel.current?.querySelector('button')?.focus()
  }, [confirm])
  return (
    <div
      className="ml-auto flex items-center gap-0.5 text-[13px] text-(--soft) [&_svg]:size-4
     [&_button]:min-h-[34px] [&_button]:px-2 [&_button]:rounded-lg [&_button]:gap-1.5 [&_button:hover]:bg-(--slate-4) [&_button:hover]:text-(--slate-12)
     @max-[491px]:[&_button]:size-[44px] pointer-coarse:[&_button]:min-h-[44px]"
    >
      <a
        href="/profile#following"
        className="min-h-9 gap-1.5 rounded-lg px-2 hover:bg-(--slate-4) hover:text-(--slate-12) @max-[830px]:hidden!"
      >
        <UserRoundCheck aria-hidden="true" />
        Following
      </a>
      {connection && <Connections {...connection} trigger={connect} fallback={more} />}
      <RssAgentCard />
      <Dialog.Root
        onOpenChange={(next) => {
          if (next) setConfirm(false)
        }}
      >
        <Dialog.Trigger
          type="button"
          ref={more}
          aria-label="More feed actions"
          title="More feed actions"
        >
          <Ellipsis aria-hidden="true" />
        </Dialog.Trigger>
        <Dialog.Portal>
          <ToolPanel
            title={confirm ? 'Mark all as read' : 'More feed actions'}
            anchor={more}
            onCloseAutoFocus={(event) => {
              if (pick.current) {
                pick.current = false
                requestAnimationFrame(() => openFinder({ random: true, query: '' }))
              } else if (pending.current) {
                pending.current = false
                event.preventDefault()
                connect.current?.click()
              }
            }}
          >
            {confirm && action ? (
              <div ref={cancel}>
                <Confirmation action={action} />
              </div>
            ) : (
              <div className="grid gap-1 [&_a]:min-h-[44px] [&_a]:rounded-lg [&_a]:gap-2 [&_a]:px-2 [&_a:hover]:bg-(--slate-4) [&_button]:justify-start [&_button]:gap-2 [&_button]:px-2">
                {enabled('random') && (
                  <Dialog.Close
                    type="button"
                    onClick={() => {
                      pick.current = true
                    }}
                  >
                    <Shuffle />
                    Discover a random article
                  </Dialog.Close>
                )}
                <div className="hidden gap-1 [[data-compact=true]_&]:grid">
                  <a href="/profile#following">
                    <UserRoundCheck aria-hidden="true" />
                    Following
                  </a>
                  {connection && (
                    <Dialog.Close
                      type="button"
                      onClick={() => {
                        pending.current = true
                      }}
                    >
                      <Webhook aria-hidden="true" />
                      Connections
                    </Dialog.Close>
                  )}
                </div>
                <details>
                  <summary className="flex min-h-[44px] cursor-pointer items-center gap-2 rounded-lg px-2 hover:bg-(--slate-4)">
                    <Info aria-hidden="true" />
                    About this feed
                  </summary>
                  <p className="p-2 text-(--soft)">
                    Browse the last 30 days of articles and research. Filter by topic or source and
                    select a title to open the original at the publisher.
                  </p>
                </details>
                <a href="/publishers">For publishers</a>
                {telegram && (
                  <a
                    href={'https://t.me/' + telegram}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label="Follow CSBuddy on Telegram"
                  >
                    <Send aria-hidden="true" />
                    Telegram <ArrowUpRight aria-hidden="true" />
                  </a>
                )}
                <Invite url={discord} label="Discord" className="" />
                {action && (
                  <div className="mt-1 border-0 border-t border-solid border-(--line) pt-2">
                    <button
                      type="button"
                      className={markClasses + ' w-full'}
                      disabled={action.disabled}
                      onClick={() => setConfirm(true)}
                    >
                      <CheckCheck aria-hidden="true" />
                      Mark all as read
                    </button>
                  </div>
                )}
              </div>
            )}
          </ToolPanel>
        </Dialog.Portal>
      </Dialog.Root>
    </div>
  )
}
