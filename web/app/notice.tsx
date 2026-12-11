'use client'
import { create } from 'zustand'

type Notice = { text: string; undo?: () => void }
const useNotice = create<{ current?: Notice }>(() => ({}))

export function notify(text: string, undo?: () => void) {
  useNotice.setState({ current: { text, undo } })
}

export function UndoNotice() {
  const notice = useNotice((s) => s.current)
  function dismiss() {
    useNotice.setState({ current: undefined })
  }
  return (
    <div role="status" aria-live="polite">
      {notice && (
        <div className="undo-notice fixed z-10 bottom-4 left-4 max-w-[calc(100vw-32px)] flex gap-3 items-center px-4 py-2 rounded-xl bg-(--slate-3) border border-(--slate-7) shadow-xl text-sm wrap-anywhere">
          <span className="line-clamp-2">{notice.text}</span>
          {notice.undo && (
            <button
              type="button"
              className="text-(--accent) min-h-9"
              onClick={() => {
                dismiss()
                notice.undo?.()
              }}
            >
              Undo
            </button>
          )}
          <button
            type="button"
            className="size-9 shrink-0"
            aria-label="Dismiss notification"
            onClick={dismiss}
          >
            ×
          </button>
        </div>
      )}
    </div>
  )
}
