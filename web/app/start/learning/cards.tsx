import { useState } from 'react'
import { ArrowUpRight, Brain, FlaskConical, Lightbulb } from 'lucide-react'
import { updateStart, readStart } from '../preferences'
import type { Board } from '../use-dashboard'
import { heading, action, chip, small, muted, field } from '../ui'
import {
  collection,
  daily,
  paperById,
  subjects,
  type Paper,
  type Quiz,
  type Challenge
} from './content'
import { topicById } from './topics'
import { Resource } from './lesson'
import { Save } from './save'
function Research({ paper, board }: { paper?: Paper; board: Board }) {
  const [choice, choose] = useState('')
  const row = paperById.get(choice) ?? paper
  if (!row)
    return (
      <a href="/resources" className={small}>
        Browse research archives →
      </a>
    )
  const related = paperById.get(row.related)
  return (
    <>
      <h2 className={heading}>
        <FlaskConical className="text-[#8dbfff]" />
        Research spotlight
      </h2>
      <h3 className="text-xl font-semibold mt-4 tracking-tight">{row.title}</h3>
      <p className={muted}>
        {row.authors} · {row.year} · {row.subject}
        {row.url.includes('arxiv.org') ? ' · Preprint' : ''}
      </p>
      <p className="max-w-[76ch] my-4 leading-relaxed">{row.note}</p>
      <div className="flex gap-2 flex-wrap items-center">
        <a className={action} href={row.url} target="_blank" rel="noreferrer">
          Read abstract <ArrowUpRight />
        </a>
        <Save kind="papers" id={row.id} board={board} />
        {related && (
          <button type="button" className={small} onClick={() => choose(related.id)}>
            Related · {related.title}
          </button>
        )}
      </div>
      <div className="mt-4 grid gap-3 grid-cols-2 max-620:grid-cols-1">
        <Resource id={row.resource} label="Study the background" />
        <label className={muted}>
          Research collection
          <select
            aria-label="Research collection"
            className={field}
            value={row.id}
            onChange={(e) => choose(e.target.value)}
          >
            {collection.papers.map((p) => (
              <option key={p.id} value={p.id}>
                {board.settings.progress.papers.includes(p.id) ? '★ ' : ''}
                {p.title}
              </option>
            ))}
          </select>
        </label>
      </div>
    </>
  )
}
function Practice({ challenge, board }: { challenge: Challenge; board: Board }) {
  const { day, settings } = board
  const [selected, set] = useState<{ id: string; day: number }>()
  const item = collection.challenges.find((c) => c.id === selected?.id) ?? challenge
  const date = selected?.day ?? day
  const rows = settings.progress.challenges
  const result = rows.find((c) => c.id === item.id && c.day === date)?.result
  function mark(value?: 'solved' | 'skipped') {
    const progress = readStart().value.progress
    const next = progress.challenges.filter((c) => c.id !== item.id || c.day !== date)
    if (value) next.unshift({ id: item.id, day: date, result: value })
    updateStart({ progress: { ...progress, challenges: next.slice(0, 365) } })
  }
  return (
    <>
      <h2 className={heading}>
        <Lightbulb className="text-(--amber-11)" />
        Daily challenge
      </h2>
      <p className={muted + ' mt-4'}>
        {subjects[item.weekday]} · {item.difficulty} · {topicById.get(item.topic)?.title}
      </p>
      <h3 className="text-lg font-semibold my-2">{item.title}</h3>
      <p className="text-sm leading-relaxed">{item.prompt}</p>
      <details className="my-3 text-sm" key={item.id}>
        <summary className="cursor-pointer text-(--amber-11) py-2">Show hint</summary>
        {item.hint}
      </details>
      <Resource id={item.resource} label="Practice resource" />
      {board.privateView && (
        <div className="flex gap-2 flex-wrap mt-4">
          {result ? (
            <>
              <span role="status" className={muted + ' self-center'}>
                {result === 'solved' ? 'Solved' : 'Skipped'}
              </span>
              <button className={chip} type="button" onClick={() => mark()}>
                Undo
              </button>
            </>
          ) : null}
          {result !== 'solved' && (
            <button type="button" className={chip} onClick={() => mark('solved')}>
              Mark as solved
            </button>
          )}
          {!result && (
            <button type="button" className={small} onClick={() => mark('skipped')}>
              Skip challenge
            </button>
          )}
          {(rows.length > 0 || selected) && (
            <select
              className={field}
              aria-label="Revisit challenge"
              value={selected ? selected.day + '/' + selected.id : ''}
              onChange={(e) => set(rows.find((r) => r.day + '/' + r.id === e.target.value))}
            >
              <option value="">Today’s challenge</option>
              {rows.map((r) => (
                <option value={r.day + '/' + r.id} key={r.day + '/' + r.id}>
                  {new Date(r.day * 86400000).toISOString().slice(0, 10)} ·{' '}
                  {collection.challenges.find((c) => c.id === r.id)?.title ?? 'Retired challenge'} ·{' '}
                  {r.result}
                </option>
              ))}
            </select>
          )}
        </div>
      )}
    </>
  )
}
function Knowledge({ quiz, board }: { quiz: Quiz; board: Board }) {
  const { day, settings, privateView } = board
  const first = settings.progress.quizzes.find((q) => q.day === day && q.id === quiz.id)
  const [choice, choose] = useState<number | undefined>(first?.answer)
  const [submitted, submit] = useState(!!first)
  const topic = topicById.get(quiz.topic)!
  return (
    <>
      <h2 className={heading}>
        <Brain className="text-(--violet-11)" />
        Quick quiz
      </h2>
      <form
        onSubmit={(e) => {
          e.preventDefault()
          if (choice === undefined) return
          submit(true)
          const progress = readStart().value.progress
          if (privateView && !progress.quizzes.some((r) => r.day === day && r.id === quiz.id))
            updateStart({
              progress: {
                ...progress,
                quizzes: [{ id: quiz.id, day, answer: choice }, ...progress.quizzes].slice(0, 365)
              }
            })
        }}
      >
        <fieldset className="mt-4 space-y-2 min-w-0" disabled={submitted}>
          <legend className="mb-3 text-sm font-medium">{quiz.prompt}</legend>
          {quiz.choices.map((text, i) => (
            <label
              className="flex items-center gap-3 py-2 px-3 bg-(--slate-3) rounded-lg text-sm cursor-pointer min-h-10"
              key={text}
            >
              <input
                type="radio"
                name="answer"
                required
                checked={choice === i}
                onChange={() => choose(i)}
              />
              {text}
            </label>
          ))}
        </fieldset>
        <div role="status">
          {submitted && (
            <div className="mt-3 grid gap-2">
              <strong className={choice === quiz.answer ? 'text-(--mint-11)' : 'text-(--amber-11)'}>
                {choice === quiz.answer ? 'Correct' : 'Answer · ' + quiz.choices[quiz.answer]}
              </strong>
              <p className={muted}>{quiz.explanation}</p>
              <Resource id={topic.resources[0]} label="Learn more" />
              {first && (
                <p className={muted}>
                  First attempt · {first.answer === quiz.answer ? 'correct' : 'incorrect'}
                </p>
              )}
            </div>
          )}
        </div>
        {submitted ? (
          <button
            type="button"
            className={small}
            onClick={() => {
              choose(undefined)
              submit(false)
            }}
          >
            Retry quiz
          </button>
        ) : (
          <button className={action + ' mt-3'} disabled={choice === undefined} type="submit">
            Submit answer
          </button>
        )}
      </form>
    </>
  )
}
export default function Learning({
  board,
  id,
  topic
}: {
  board: Board
  id: 'challenge' | 'quiz' | 'research'
  topic: string
}) {
  const data = daily(board.day, board.settings.interests, topic, [
    ...board.today.map((r) => r.item.publisherUrl ?? r.item.url),
    ...board.picks.map((r) => r.card.url)
  ])
  switch (id) {
    case 'challenge':
      return <Practice board={board} challenge={data.challenge} key={board.day} />
    case 'quiz':
      return <Knowledge board={board} quiz={data.quiz} key={board.day + data.quiz.id} />
    case 'research':
      return <Research board={board} paper={data.paper} key={board.day} />
  }
}
