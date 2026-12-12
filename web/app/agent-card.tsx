'use client'

import { brandText } from './wordmark'
import { useRef, useState } from 'react'
import { useRegistration } from './webmcp/register'
import { createNotifications, Notifications } from './notice'
import { CopyButton } from './copy-button'
import * as Dialog from '@radix-ui/react-dialog'
import { ArrowUpRight, Bot, ChevronRight, X } from 'lucide-react'
import { agentGuides, connectionPrompts, type AgentArea } from './agent-guidance'

const overlayClasses = `fixed inset-0 z-4 [background:#0009] motion-safe:[&[data-state=open]]:animate-overlay-enter
    motion-safe:[&[data-state=closed]]:animate-overlay-exit [.agent-rss-overlay&]:z-24`
const agentCardClasses = `[&_h2_svg]:text-(--violet-11) [--panel-offset-y:-8px] [--panel-start-opacity:0] absolute z-5 top-[calc(100%+12px)] right-0
    w-[min(432px,calc(100vw-32px))] max-h-[calc(100dvh-var(--header-height)-20px)] overflow-y-auto overscroll-contain
    p-[17px_18px_10px] [border:1px_solid_var(--slate-7)] rounded-[13px]
    [background:linear-gradient(135deg,color-mix(in_srgb,var(--violet-9)_9%,transparent),transparent_65%),var(--slate-2)]
    [box-shadow:0_20px_50px_#0007] text-[13px] [&_h2]:flex [&_h2]:items-center [&_h2]:gap-[8px] [&_h2]:text-[16px]
    [&_h2]:font-[660] [&_summary]:flex [&_summary]:items-center [&_summary]:gap-[8px] [&_summary]:cursor-pointer
    [&_summary]:[list-style:none] [&_summary]:min-h-[39px] [&_summary]:mt-[10px] [&_summary]:[border-top:1px_solid_var(--line)]
    [&_summary]:text-(--soft) [&_p]:m-[6px_0_14px] [&_p]:text-(--soft) [&_summary_svg]:size-[15px]
    [&_summary::-webkit-details-marker]:hidden [&_summary:hover]:text-(--slate-12)
    [&_details[open]_summary_svg]:transform-[rotate(90deg)] [&_details[open]]:pb-[6px]
    [&_:is(.agent-tool-section,.agent-examples)]:my-[16px] [&_h3]:m-[0_0_8px] [&_h3]:text-[13px] [&_h3]:text-(--slate-12)
    [&_textarea]:w-full [&_textarea]:mt-[8px] [&_textarea]:p-[6px] [&_textarea]:[border:1px_solid_var(--slate-7)]
    [&_textarea]:rounded-[6px] [&_textarea]:[background:var(--slate-1)] [&_textarea]:text-inherit [&_textarea]:[font:inherit]
    [&_textarea]:resize-y max-950:[--panel-offset-y:100%] max-950:[--panel-start-opacity:1] max-950:fixed
    max-950:inset-[auto_0_0] max-950:w-auto max-950:max-h-mobile-dialog
    max-950:pb-[calc(16px+env(safe-area-inset-bottom,0px))] max-950:rounded-[17px_17px_0_0]
    motion-safe:[&[data-state=open]]:animate-panel-enter motion-safe:[&[data-state=closed]]:animate-panel-exit
    [.agent-card-rss&]:z-25 min-[951px]:[.agent-card-rss&]:fixed min-[951px]:[.agent-card-rss&]:inset-[50%_auto_auto_50%]
    min-[951px]:[.agent-card-rss&]:transform-[translate(-50%,-50%)]
    min-[951px]:[.agent-card-rss&]:w-[min(488px,calc(100vw-32px))] min-[951px]:[.agent-card-rss&]:max-h-[calc(100dvh-48px)]`

export function AgentCard({ area = 'archive' }: { area?: AgentArea }) {
  const [open, setOpen] = useState(false)
  const trigger = useRef<HTMLButtonElement>(null)
  const status = useRegistration((state) => state.status)
  const connectionStatus = useRegistration((state) => state.connections)
  const registration = {
    ready: 'WebMCP registered here.',
    pending: 'Checking browser tools…',
    failed: 'Tool registration failed. Try reloading or use the REST link.',
    unsupported: 'This browser has no WebMCP registry. Use the REST link.'
  }
  const [context, setContext] = useState('')
  const [include, setInclude] = useState(false)
  const [channel] = useState(createNotifications)
  const guide = agentGuides[area]
  const rss = area === 'rss'
  const panel = (
    <>
      <Dialog.Overlay
        className={
          rss ? `overlay agent-rss-overlay ${overlayClasses}` : `overlay ${overlayClasses}`
        }
        onClick={() => setOpen(false)}
      />
      <Dialog.Content
        className={
          rss ? `agent-card agent-card-rss ${agentCardClasses}` : `agent-card ${agentCardClasses}`
        }
        onCloseAutoFocus={(event) => {
          event.preventDefault()
          channel.clear()
          trigger.current?.focus({ preventScroll: true })
        }}
      >
        <div className="agent-card-header flex items-center gap-[8px] justify-between">
          <Dialog.Title>
            <Bot aria-hidden="true" />
            {guide.title}
          </Dialog.Title>
          <Dialog.Close
            className="agent-close [.agent-card_&]:flex-none [.agent-card_&]:rounded-[8px] [.agent-card_&]:text-(--soft)
              [.agent-card_&]:size-[34px] [&:hover]:[background:var(--slate-4)] [&:hover]:text-(--slate-12)"
            aria-label="Close AI agent card"
          >
            <X aria-hidden="true" />
          </Dialog.Close>
        </div>
        <Dialog.Description>
          {registration[status]} Only the preview text is copied.
        </Dialog.Description>
        {context && (
          <label className="flex items-center gap-2 text-(--soft)">
            <input
              type="checkbox"
              checked={include}
              onChange={(event) => setInclude(event.target.checked)}
            />
            Include public scope · {context}
          </label>
        )}
        <section
          className="agent-examples [&_summary]:mt-0 [&_details>p]:m-[0_0_10px] [&_details>p]:p-[9px_11px]
            [&_details>p]:[border:1px_solid_var(--line)] [&_details>p]:rounded-[8px] [&_details>p]:[background:var(--slate-1)]
            [&_details>p]:text-(--slate-11) [&_details>p]:leading-[1.55] [&_details>p]:wrap-anywhere"
        >
          {rss && connectionStatus === 'failed' && (
            <p>Connections tools failed to load. Use the Connections drawer or reload.</p>
          )}
          <h3>{rss ? 'Example prompt' : 'Example prompts'}</h3>
          {guide.prompts.map(({ label, text: prompt }, i) => (
            <details key={label} open={i === 0}>
              <summary>
                <ChevronRight aria-hidden="true" />
                {label}
              </summary>
              <CopyButton
                write={channel.copyText}
                value={prompt + (include ? context : '')}
                label="Copy prompt with URL"
              />
              <p>
                {brandText(prompt)}
                {include && context}
              </p>
            </details>
          ))}
          {rss && connectionStatus === 'ready' && (
            <>
              <h3>RSS Connections · Browser only</h3>
              <p>
                Approve private reads and actions in this browser. Enter credentials yourself in the
                drawer.
              </p>
              {connectionPrompts.map(({ label, text }) => (
                <details key={label}>
                  <summary>
                    <ChevronRight aria-hidden="true" />
                    {label}
                  </summary>
                  <CopyButton
                    write={channel.copyText}
                    value={text}
                    label={'Copy prompt: ' + label}
                  />
                  <p>{brandText(text)}</p>
                </details>
              ))}
              <a href="/agents#connections" className="text-(--mint-11)">
                Explore Connections tools <ArrowUpRight aria-hidden="true" />
              </a>
            </>
          )}
        </section>
        <p>{brandText(guide.description)}</p>
        <a
          className="my-3 gap-2 font-semibold text-(--violet-11) hover:underline"
          href={'/agents#' + area}
        >
          Explore the full agent guide <ArrowUpRight aria-hidden="true" />
        </a>
        <section
          className="agent-tool-section [&_dl]:grid [&_dl]:gap-[8px] [&_dl]:m-0 [&_dl_div]:p-[7px_9px]
            [&_dl_div]:[border:1px_solid_var(--slate-6)] [&_dl_div]:rounded-[7px] [&_dl_div]:[background:var(--slate-2)]
            [&_dt]:wrap-anywhere [&_dt]:text-(--violet-11) [&_code]:text-[12px]
            min-[650px]:[.agent-card:not(.agent-card-rss)_&_dl]:grid-cols-2 [&_dd]:m-[3px_0_0] [&_dd]:text-(--soft)"
        >
          <h3>WebMCP tools</h3>
          <dl>
            {guide.tools.map(([name, description]) => (
              <div key={name}>
                <dt>
                  <code>{name}</code>
                </dt>
                <dd>{description}</dd>
              </div>
            ))}
          </dl>
        </section>
        <CopyButton write={channel.copyText} value={guide.url} label={guide.urlLabel} link />
        <a
          className="agent-fallback inline-flex items-center gap-[5px] my-[10px_4px] text-(--mint-11) [&_svg]:size-[14px]"
          href={guide.fallback.href}
        >
          {guide.fallback.label} <ArrowUpRight aria-hidden="true" />
        </a>
        <Notifications channel={channel} />
      </Dialog.Content>
    </>
  )
  return (
    <div
      className={
        rss
          ? 'agent-control rss-agent-control relative flex-none'
          : 'agent-control relative flex-none'
      }
    >
      <Dialog.Root
        open={open}
        onOpenChange={(next) => {
          setOpen(next)
          setInclude(false)
          const scope = location.pathname.startsWith('/resources/') ? location.pathname : '/'
          const price = new URLSearchParams(location.search).get('price')
          const filter =
            price && ['free', 'paid', 'freemium'].includes(price) ? ' price ' + price : ''
          setContext(
            !rss && (scope !== '/' || filter)
              ? ' Use public scope ' + scope.replace(/\/page\/\d+$/, '') + filter + '.'
              : ''
          )
        }}
      >
        <Dialog.Trigger
          ref={trigger}
          className="agent-trigger h-[40px] gap-[7px] p-[0_11px] [border:1px_solid_var(--slate-6)] rounded-[9px]
            [background:var(--slate-2)] text-(--slate-12) whitespace-nowrap text-[13px] font-[580] [&:hover]:border-(--violet-7)
            [&:hover]:[background:var(--violet-3)] aria-expanded:border-(--violet-7) aria-expanded:[background:var(--violet-3)]
            [&_svg]:text-(--violet-11) min-[951px]:gap-0 max-950:w-[42px] max-950:p-0 [.rss-agent-control_&]:w-auto
            [.rss-agent-control_&]:h-[34px] [.rss-agent-control_&]:p-[0_10px] [.rss-agent-control_&]:gap-[6px]
            [.rss-agent-control_&_svg]:size-[16px]"
          aria-label={rss ? 'Ask AI about RSS' : guide.title}
        >
          <Bot aria-hidden="true" />
          {rss ? (
            <span>Ask AI</span>
          ) : (
            <span
              className="header-action-label inline-flex items-center flex-none gap-[8px] whitespace-nowrap min-[951px]:max-inline-0
                min-[951px]:overflow-hidden min-[951px]:opacity-[0]
                min-[951px]:[transition:max-inline-size_240ms_cubic-bezier(0.2,0.65,0.3,1),opacity_160ms_ease]
                min-[951px]:[&>span]:ms-[8px]
                min-[951px]:[:is(.agent-trigger,.suggest-resource):is(:hover,:focus-visible,[aria-expanded=true])_&]:max-inline-[13em]
                min-[951px]:[:is(.agent-trigger,.suggest-resource):is(:hover,:focus-visible,[aria-expanded=true])_&]:opacity-[1]
                max-950:[.agent-trigger_&]:hidden max-700:[.suggest-resource_&]:gap-[6px]"
              aria-hidden="true"
            >
              <span>{guide.title}</span>
            </span>
          )}
        </Dialog.Trigger>
        {rss ? <Dialog.Portal>{panel}</Dialog.Portal> : panel}
      </Dialog.Root>
    </div>
  )
}
