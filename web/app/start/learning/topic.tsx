import { useState, useEffect, Suspense, lazy } from 'react'
import { BookOpenCheck, ChevronRight, RotateCw, Sparkles } from 'lucide-react'
import { countAction } from '../../discovery/device'
import { remember, track } from '../activity'
import type { Board } from '../use-dashboard'
import { action, chip, small, muted, field } from '../ui'
import { topics, dailyTopic, type Topic } from './topics'
import { Save } from './save'
const Lesson = lazy(() => import('./lesson'))
function rememberTopic(topic: Topic) {
  remember({ kind: 'topic', name: topic.id })
  track('topics', [topic.id])
  countAction('start_topic_opened')
}
function TopicCard({
  topic,
  board,
  select,
  chosen
}: {
  topic: Topic
  board: Board
  select: (s: string) => void
  chosen: string
}) {
  const [detail, open] = useState(!!chosen)
  useEffect(() => {
    if (detail) rememberTopic(topic)
  }, [topic, detail])
  const [all, show] = useState(false)
  const [savedOnly, filter] = useState(false)
  const [query, search] = useState('')
  const saved = board.settings.progress.topics
  const rows = topics.filter(
    (t) =>
      (!savedOnly || saved.includes(t.id)) &&
      (t.title + ' ' + t.subject).toLowerCase().includes(query.trim().toLowerCase())
  )
  function choose(t: Topic) {
    select(t.id)
    show(false)
    open(true)
  }
  return (
    <>
      <div className="start-topic-intro">
        <div className="flex flex-wrap justify-between items-center gap-2">
          <h2 className="inline-flex! items-center gap-2 uppercase text-xs tracking-[0.12em] font-semibold text-(--mint-11)">
            <Sparkles />
            {chosen ? 'Study a topic' : 'Topic of the day'}
          </h2>
          <button
            className={small + ' max-700:mr-7'}
            type="button"
            onClick={() => show(!all)}
            aria-expanded={all}
          >
            {all ? 'Close topics' : 'Explore all topics'} <ChevronRight />
          </button>
        </div>
        <h3 className="text-[clamp(22px,3vw,32px)] leading-tight tracking-tight font-semibold mt-2">
          {topic.title}
        </h3>
        <p className="text-(--soft) mt-1 leading-relaxed">{topic.question}</p>
        <div className="flex gap-2 flex-wrap mt-4">
          <button
            className={action}
            type="button"
            aria-expanded={detail}
            onClick={() => {
              open(!detail)
            }}
          >
            {detail ? 'Close lesson' : 'Explore topic'}
            <BookOpenCheck />
          </button>
          <Save board={board} kind="topics" id={topic.id} />
          <button
            className={small}
            type="button"
            onClick={() => choose(topics[(topics.indexOf(topic) + 1) % topics.length])}
          >
            <RotateCw />
            Another topic
          </button>
          {chosen && (
            <button
              className={small}
              type="button"
              onClick={() => {
                select('')
                open(false)
              }}
            >
              Today’s topic
            </button>
          )}
        </div>
        <div className="start-topic-sky" aria-hidden="true" />
      </div>
      {detail && (
        <Suspense fallback={<p role="status">Loading lesson…</p>}>
          <Lesson topic={topic} board={board} />
        </Suspense>
      )}
      {all && (
        <div className="mt-4">
          <div className="flex flex-wrap gap-2">
            <input
              className={field + ' flex-1 min-w-36!'}
              type="search"
              placeholder="Filter topics"
              aria-label="Filter topics"
              value={query}
              onChange={(e) => search(e.target.value)}
            />
            {board.privateView && (
              <button
                type="button"
                className={chip}
                aria-pressed={savedOnly}
                onClick={() => filter(!savedOnly)}
              >
                Saved topics ({saved.length})
              </button>
            )}
          </div>
          <div className="grid grid-cols-2 max-620:grid-cols-1 mt-2 gap-1 max-h-72 overflow-auto">
            {rows.map((row) => (
              <button
                key={row.id}
                type="button"
                className={small + ' text-left justify-start!'}
                onClick={() => choose(row)}
              >
                {row.title}
              </button>
            ))}
          </div>
          {!rows.length && <p className={muted}>No matching topics.</p>}
        </div>
      )}
    </>
  )
}

export default function TopicFeature({
  board,
  chosen,
  select
}: {
  board: Board
  chosen: string
  select: (s: string) => void
}) {
  const topic = dailyTopic(board.day, board.settings.interests, chosen)
  return (
    <TopicCard
      key={chosen || topic.id + '-daily'}
      board={board}
      topic={topic}
      chosen={chosen}
      select={select}
    />
  )
}
