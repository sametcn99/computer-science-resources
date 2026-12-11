'use client'
import { useEffect, useRef, useState } from 'react'
import { Copy, Check, Link2 } from 'lucide-react'
export function CopyButton({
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
      <button
        className="agent-copy gap-[7px] font-[550] [background:var(--mint-3)] [border:1px_solid_var(--mint-6)] rounded-[7px] min-h-[40px]
          w-full text-(--mint-11) [&:hover]:[background:var(--mint-4)] [&_svg]:size-[15px]"
        type="button"
        onClick={copy}
      >
        <Icon aria-hidden="true" />
        {state === 'copied' ? 'Copied' : label}
      </button>
      <span
        className="sr absolute p-0 -m-px overflow-hidden [clip-path:inset(50%)] whitespace-nowrap [border:0] size-px"
        role="status"
      >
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
