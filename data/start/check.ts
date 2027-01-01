import { z } from 'zod'
import { slugFor } from '../../shared/resource-slug'
import { topics as interests } from '../../shared/resource-facets'
import topics from './topics.json'
import quizzes from './quizzes.json'
import challenges from './challenges.json'
import papers from './papers.json'
import resources from './resources.json'

export function checkStart(
  entries: { url: string; name: string; accessCheck?: { status: string } }[]
) {
  const eligible = new Map(
    entries.filter((e) => e.accessCheck?.status !== 'unconfirmed').map((row) => [row.url, row])
  )
  for (const ref of Object.values(resources)) {
    if (eligible.get(ref.url)?.name !== ref.name || slugFor(ref.url) !== ref.slug)
      throw Error('Review Start resource ' + ref.name)
  }
  const text = z.string().trim().min(1).max(600)
  const common = {
    id: z.string().regex(/^[a-z][a-z0-9-]{0,69}$/),
    owner: text,
    reviewed: z.iso.date().refine((date) => Date.parse(date) <= Date.now())
  }
  const resource = text.refine((key) => Object.hasOwn(resources, key))
  const unique = <T>(arr: T[]) => arr.length === new Set(arr).size
  const subject = z.enum(interests)
  const topic = text.refine((id) => topics.some((t) => t.id === id))
  const paper = text.refine((id) => papers.some((p) => p.id === id))
  z.array(
    z.strictObject({
      ...common,
      title: text,
      subject,
      question: text,
      intro: text,
      exercise: text,
      resources: z.array(resource).length(3).refine(unique),
      paper: paper.optional()
    })
  )
    .min(30)
    .parse(topics)
  z.array(
    z.strictObject({
      ...common,
      title: text,
      authors: text,
      year: z.int().min(1900).max(new Date().getFullYear()),
      subject,
      note: text,
      resource,
      related: paper,
      url: z
        .url({ protocol: /^https$/ })
        .refine((s) => !new URL(s).username && !new URL(s).password)
    })
  )
    .min(14)
    .parse(papers)
  z.array(
    z.strictObject({
      ...common,
      topic,
      prompt: text,
      choices: z.array(text).length(4).refine(unique),
      answer: z.int().min(0).max(3),
      explanation: text
    })
  )
    .min(30)
    .parse(quizzes)
  z.array(
    z.strictObject({
      ...common,
      topic,
      title: text,
      prompt: text,
      hint: text,
      resource,
      weekday: z.int().min(0).max(6),
      difficulty: z.enum(['Easy', 'Medium', 'Hard'])
    })
  )
    .min(28)
    .parse(challenges)
  for (const group of [topics, quizzes, challenges, papers])
    if (!unique(group.map((x) => x.id))) throw Error('Duplicate Start ID')
  if (!unique(papers.map((p) => p.url)) || papers.some((p) => p.id === p.related))
    throw Error('Duplicate paper or self-link')
  for (const t of topics)
    if (quizzes.filter((q) => q.topic === t.id).length !== 1)
      throw Error('Expected one quiz per topic ' + t.id)
  for (let i = 0; i < 7; i++)
    if (challenges.filter((c) => c.weekday === i).length < 4)
      throw Error('Incomplete challenge week')
}
