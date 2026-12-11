'use client'

import { useEffect, useRef, useState } from 'react'
import * as Dialog from '@radix-ui/react-dialog'
import { ArrowUpRight, Bot, Check, ChevronRight, Copy, Link2, X } from 'lucide-react'
import { agentGuides, type AgentArea } from './agent-guidance'

function CopyButton({
  value,
  label,
  link = false
}: {
  value: string
  label: string
  link?: boolean
}) {
  const manual = useRef<HTMLTextAreaElement>(null)
  const [state, setState] = useState<'idle' | 'copied' | 'manual'>('idle')
  useEffect(() => {
    if (state === 'manual') manual.current?.focus()
    if (state !== 'copied') return
    const timer = window.setTimeout(() => setState('idle'), 2200)
    return () => window.clearTimeout(timer)
  }, [state])
  async function copy() {
    try {
      await navigator.clipboard.writeText(value)
      setState('copied')
    } catch {
      setState('manual')
    }
  }
  const Icon = state === 'copied' ? Check : link ? Link2 : Copy
  return (
    <>
      <button className="agent-copy" type="button" onClick={copy}>
        <Icon aria-hidden="true" />
        {state === 'copied' ? 'Copied' : label}
      </button>
      <span className="sr" role="status">
        {state === 'copied'
          ? 'Copied to clipboard'
          : state === 'manual'
            ? 'Select the text below to copy it manually.'
            : ''}
      </span>
      {state === 'manual' && (
        <textarea
          ref={manual}
          aria-label="Select and copy manually"
          readOnly
          rows={link ? 2 : 6}
          value={value}
          onFocus={(event) => event.currentTarget.select()}
        />
      )}
    </>
  )
}

export function AgentCard({ area = 'archive' }: { area?: AgentArea }) {
  const [open, setOpen] = useState(false)
  const trigger = useRef<HTMLButtonElement>(null)
  const guide = agentGuides[area]
  const rss = area === 'rss'
  const panel = (
    <>
      <Dialog.Overlay
        className={rss ? 'overlay agent-rss-overlay' : 'overlay'}
        onClick={() => setOpen(false)}
      />
      <Dialog.Content
        className={rss ? 'agent-card agent-card-rss' : 'agent-card'}
        onCloseAutoFocus={(event) => {
          event.preventDefault()
          trigger.current?.focus({ preventScroll: true })
        }}
      >
        <div className="agent-card-header">
          <Dialog.Title>
            <Bot aria-hidden="true" />
            {guide.title}
          </Dialog.Title>
          <Dialog.Close className="agent-close" aria-label="Close AI agent card">
            <X aria-hidden="true" />
          </Dialog.Close>
        </div>
        <Dialog.Description>{guide.description}</Dialog.Description>
        <section className="agent-tool-section">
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
        <section className="agent-examples">
          <h3>{rss ? 'Example prompt' : 'Example prompts'}</h3>
          {guide.prompts.map(({ label, text }, i) => (
            <details key={label} open={i === 0}>
              <summary>
                <ChevronRight aria-hidden="true" />
                {label}
              </summary>
              <p>{text}</p>
              <CopyButton value={text} label="Copy prompt with URL" />
            </details>
          ))}
        </section>
        <CopyButton value={guide.url} label={guide.urlLabel} link />
        <a className="agent-fallback" href={guide.fallback.href}>
          {guide.fallback.label} <ArrowUpRight aria-hidden="true" />
        </a>
      </Dialog.Content>
    </>
  )
  return (
    <div className={rss ? 'agent-control rss-agent-control' : 'agent-control'}>
      <Dialog.Root open={open} onOpenChange={setOpen}>
        <Dialog.Trigger
          ref={trigger}
          className="agent-trigger"
          aria-label={rss ? 'Ask AI about RSS' : guide.title}
        >
          <Bot aria-hidden="true" />
          {rss ? (
            <span>Ask AI</span>
          ) : (
            <span className="header-action-label" aria-hidden="true">
              <span>{guide.title}</span>
            </span>
          )}
        </Dialog.Trigger>
        {rss ? <Dialog.Portal>{panel}</Dialog.Portal> : panel}
      </Dialog.Root>
    </div>
  )
}
