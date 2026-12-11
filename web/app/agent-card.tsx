'use client'

import { useEffect, useRef, useState } from 'react'
import * as Dialog from '@radix-ui/react-dialog'
import { Bot, Check, ChevronRight, Copy, Link2, X } from 'lucide-react'
import { origin } from './shared'

const archiveUrl = origin + '/'
const example =
  'Find three free SQL courses for beginners with interactive exercises. Compare them and link to each course.'
const prompt = `Use the archive at ${archiveUrl} to help me. ${example}`

function CopyButton({ value, label }: { value: string; label: string }) {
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
  const Icon = state === 'copied' ? Check : value === archiveUrl ? Link2 : Copy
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
          rows={value === archiveUrl ? 2 : 6}
          value={value}
          onFocus={(event) => event.currentTarget.select()}
        />
      )}
    </>
  )
}

export function AgentCard() {
  const [open, setOpen] = useState(false)
  const trigger = useRef<HTMLButtonElement>(null)
  return (
    <div className="agent-control">
      <Dialog.Root open={open} onOpenChange={setOpen}>
        <Dialog.Trigger ref={trigger} className="agent-trigger" aria-label="Ask your AI agent">
          <Bot aria-hidden="true" />
          <span className="header-action-label" aria-hidden="true">
            <span>Ask your AI agent</span>
          </span>
        </Dialog.Trigger>
        <Dialog.Overlay className="overlay" onClick={() => setOpen(false)} />
        <Dialog.Content
          className="agent-card"
          onCloseAutoFocus={(event) => {
            event.preventDefault()
            trigger.current?.focus({ preventScroll: true })
          }}
        >
          <div className="agent-card-header">
            <Dialog.Title>
              <Bot aria-hidden="true" />
              Ask your AI agent
            </Dialog.Title>
            <Dialog.Close className="agent-close" aria-label="Close AI agent card">
              <X aria-hidden="true" />
            </Dialog.Close>
          </div>
          <Dialog.Description>
            Share the archive URL with your AI agent and tell it what you want to learn.
          </Dialog.Description>
          <CopyButton value={archiveUrl} label="Copy archive URL" />
          <details
            onToggle={(event) => {
              if (event.currentTarget.open) event.currentTarget.scrollIntoView({ block: 'nearest' })
            }}
          >
            <summary>
              <ChevronRight aria-hidden="true" />
              Example prompt
            </summary>
            <p>“{example}”</p>
            <CopyButton value={prompt} label="Copy prompt with URL" />
          </details>
        </Dialog.Content>
      </Dialog.Root>
    </div>
  )
}
