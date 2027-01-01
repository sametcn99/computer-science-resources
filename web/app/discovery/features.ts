// Roll back individual surfaces without changing what a profile can read or export.
const disabled = new Set(
  (process.env.NEXT_PUBLIC_CSBUDDY_DISABLED ?? '').split(',').map((v) => v.trim())
)
export const enabled = (
  feature:
    | 'search'
    | 'queue'
    | 'random'
    | 'visits'
    | 'start'
    | 'calendar'
    | 'stories'
    | 'workspace'
    | 'personalization'
    | 'learning'
    | 'trends'
    | 'tools'
    | 'offline-start'
    | 'new-tab'
) => !disabled.has(feature)
