import { z } from 'zod'
import { pageTool, publicContext } from './page-tools'
import { opened } from './results'
import type { Settings } from '../profile/local'

type Item = Settings['compared'][number]
export type Proposal = {
  kind: 'comparison' | 'collection' | 'plan'
  name: string
  items: Item[]
  tasks?: string[]
}
export type Scope = { collection: string; price: string; slug?: string }
const slug = z.string().min(1).max(512)
const title = z.string().trim().min(1).max(60)
const details = z.object({
  slug,
  name: z.string(),
  url: z.url({ protocol: /^https?$/ }),
  price: z.string(),
  topic: z.string(),
  labels: z.array(z.string()),
  checked: z.string().optional()
})
const output = opened.extend({ count: z.int() })
export function catalogTools(
  lifetime: AbortSignal,
  scope: () => Scope,
  open: (draft: Proposal) => boolean
) {
  let busy = false
  async function preview(
    kind: Proposal['kind'],
    name: string,
    slugs: string[],
    signal: AbortSignal,
    tasks?: string[]
  ) {
    if (new Set(slugs).size !== slugs.length) return { error: 'Choose distinct catalog slugs.' }
    const blocked = { error: 'Finish the open review before starting another.' }
    if (busy || document.querySelector('[role=dialog]')) return blocked
    busy = true
    try {
      const response = await fetch('/api/v1/resources/batch', {
        method: 'POST',
        credentials: 'omit',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ slugs }),
        signal
      })
      if (!response.ok) return { error: 'Could not load the selection.', status: response.status }
      const result = z
        .array(details)
        .length(slugs.length)
        .safeParse((await response.json()).results)
      if (!result.success)
        return { error: 'A resource is unavailable. Verify all slugs with browse_collection.' }
      const items = result.data.map((row) => ({ ...row, kind: 'resource' as const }))
      if (new Set(items.map((r) => r.url)).size !== items.length)
        return { error: 'Choose different resource URLs.' }
      signal.throwIfAborted()
      if (document.querySelector('[role=dialog]')) return blocked
      if (!open({ kind, name, items, tasks })) return blocked
      return { opened: true, count: items.length, saved: false }
    } finally {
      busy = false
    }
  }
  return [
    publicContext(lifetime, () => ({ area: 'archive', ...scope() })),
    pageTool(
      'preview_resource_comparison',
      'Show 2–4 distinct resources side by side for review. The user decides whether to save.',
      z.strictObject({ slugs: z.array(slug).min(2).max(4) }),
      output,
      lifetime,
      false,
      ({ slugs }, signal) => preview('comparison', 'Compare resources', slugs, signal)
    ),
    pageTool(
      'draft_collection',
      'Open an ordered collection of 1–6 catalog resources for manual review and saving.',
      z.strictObject({ name: title, slugs: z.array(slug).min(1).max(6) }),
      output,
      lifetime,
      false,
      ({ name, slugs }, signal) => preview('collection', name, slugs, signal)
    ),
    pageTool(
      'draft_study_plan',
      'Preview a study plan with one distinct catalog slug and a practice task per session. Users can download the plan or save its resources.',
      z.strictObject({
        name: title,
        sessions: z
          .array(z.strictObject({ slug, task: z.string().trim().min(1).max(500) }))
          .min(1)
          .max(6)
      }),
      output,
      lifetime,
      false,
      ({ name, sessions }, signal) =>
        preview(
          'plan',
          name,
          sessions.map((s) => s.slug),
          signal,
          sessions.map((s) => s.task)
        )
    )
  ]
}
