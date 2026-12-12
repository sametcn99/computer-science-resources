'use client'
import { useEffect, useRef, useState } from 'react'
import { Copy, Link2 } from 'lucide-react'
import { copyText } from './notice'
export function CopyButton({
  value,
  label,
  write = copyText,
  link = false
}: {
  value: string
  label: string
  write?: typeof copyText
  link?: boolean
}) {
  const manual = useRef<HTMLTextAreaElement>(null)
  const [fallback, setFallback] = useState(false)
  useEffect(() => {
    if (fallback) manual.current?.focus()
  }, [fallback])
  function copy() {
    setFallback(false)
    void write(value, link ? 'Link copied' : 'Copied to clipboard', () => setFallback(true))
  }
  const Icon = link ? Link2 : Copy
  return (
    <>
      <button
        className="agent-copy gap-[7px] font-[550] [background:var(--mint-3)] [border:1px_solid_var(--mint-6)] rounded-[7px] min-h-[40px]
          w-full text-(--mint-11) [&:hover]:[background:var(--mint-4)] [&_svg]:size-[15px]"
        type="button"
        onClick={copy}
      >
        <Icon aria-hidden="true" />
        {label}
      </button>
      {fallback && (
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
