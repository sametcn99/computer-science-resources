'use client'
import { useState, useRef } from 'react'
import { verifyBot, type BotKey } from '../../../shared/bot-signature'
import { crawlerUserAgent } from '../../../shared/crawler'

export function Verify({ keys }: { keys: BotKey[] }) {
  const seen = useRef(new Map<string, number>())
  const [message, setMessage] = useState('')
  const revision = useRef(0)
  if (!keys.length)
    return <p>No public signing key is available yet. Treat requests as unverified.</p>
  async function check(fields: HTMLFieldSetElement) {
    const version = ++revision.current
    const value = (name: string) =>
      (fields.elements.namedItem(name) as HTMLInputElement).value.trim()
    let duplicate = false
    try {
      const valid = await verifyBot(
        {
          method: 'GET',
          uri: value('uri'),
          userAgent: value('agent'),
          input: value('input'),
          signature: value('signature')
        },
        keys,
        (id, expires) => {
          if (version !== revision.current) return false
          for (const [key, end] of seen.current)
            if (end <= Date.now() / 1000) seen.current.delete(key)
          if (seen.current.has(id)) {
            duplicate = true
            return false
          }
          seen.current.set(id, expires)
          return true
        }
      )
      if (version === revision.current)
        setMessage(
          valid
            ? 'Valid CSBuddyBot signature.'
            : duplicate
              ? 'Already checked on this page. Reject repeated nonces.'
              : 'Unverified. Check the URL, headers, timestamp and current key.'
        )
    } catch {
      if (version === revision.current)
        setMessage('Unable to verify. Check the input and browser support for Ed25519.')
    }
  }
  return (
    <fieldset
      className="mt-5 min-w-0 grid gap-3 rounded-xl border border-(--line) p-4"
      onInput={() => {
        revision.current++
        setMessage('')
      }}
    >
      <p>
        Check a recent GET request in this browser. Enter only a public URL and the three header
        values. Never paste private links, tokens or cookies.
      </p>
      {(
        [
          ['uri', 'Original HTTPS URL including query'],
          ['agent', 'User-Agent'],
          ['input', 'Signature-Input'],
          ['signature', 'Signature']
        ] as const
      ).map(([name, label]) => (
        <label key={name} className="flex min-w-0 flex-col gap-1">
          {label}
          <input
            name={name}
            autoComplete="off"
            type={name === 'uri' ? 'url' : 'text'}
            placeholder={name === 'agent' ? crawlerUserAgent : undefined}
            required
            maxLength={name === 'uri' ? 8192 : 1024}
            spellCheck={false}
            className="min-w-0 rounded-lg border border-(--line) bg-(--slate-2) px-3 py-2 text-inherit"
          />
        </label>
      ))}
      <button
        type="button"
        onClick={(e) => void check(e.currentTarget.closest('fieldset')!)}
        className="w-fit rounded-lg bg-(--mint-3) px-4 py-2 font-semibold text-(--mint-11) hover:bg-(--mint-4)"
      >
        Verify signature
      </button>
      <output aria-live="polite">{message}</output>
    </fieldset>
  )
}
