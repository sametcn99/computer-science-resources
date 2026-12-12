'use client'

import { useEffect, useState } from 'react'

const week = 7 * 86400000

// Static HTML can outlive the badge. Calculate after hydration and expire in open tabs.
export function NewResource({ addedAt }: { addedAt: string }) {
  const [visible, setVisible] = useState(false)
  useEffect(() => {
    const age = Date.now() - Date.parse(addedAt)
    if (!(age >= 0 && age < week)) {
      setVisible(false)
      return
    }
    setVisible(true)
    const timer = window.setTimeout(() => setVisible(false), week - age)
    return () => window.clearTimeout(timer)
  }, [addedAt])
  if (!visible) return null
  return (
    <time
      dateTime={addedAt}
      title={'Added ' + addedAt.slice(0, 10) + ' UTC'}
      className="ml-1.5 inline-block rounded bg-(--mint-3) px-1.5 py-0.5 align-middle text-[10px] font-bold leading-tight tracking-wide text-(--mint-11)"
    >
      NEW
    </time>
  )
}
