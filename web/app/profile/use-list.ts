import { useEffect, useState } from 'react'

export function useList<T>(url: string, enabled: boolean) {
  const [rows, setRows] = useState<T[]>()
  const [failed, setFailed] = useState(false)
  useEffect(() => {
    if (!enabled || rows) return
    const c = new AbortController()
    setFailed(false)
    fetch(url, { signal: c.signal })
      .then((r) => {
        if (!r.ok) throw Error()
        return r.json()
      })
      .then(setRows)
      .catch(() => {
        if (!c.signal.aborted) setFailed(true)
      })
    return () => c.abort()
  }, [url, enabled, rows])
  return { rows, failed }
}
