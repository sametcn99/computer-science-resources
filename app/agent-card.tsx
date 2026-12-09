'use client'

import { useEffect, useRef, useState } from 'react'
import { Bot, Check, ChevronRight, Copy, Link2 } from 'lucide-react'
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
      <button type="button" onClick={copy}>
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
  return (
    <section className="agent-card" aria-label="Ask your AI agent">
      <strong>
        <Bot aria-hidden="true" />
        Ask your AI agent
      </strong>
      <p>
        This archive is optimized for AI agents. Share the URL and tell your agent what you want to
        learn.
      </p>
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
    </section>
  )
}
