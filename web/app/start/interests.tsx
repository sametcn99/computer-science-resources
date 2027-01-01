import { useState } from 'react'
import { topics } from '../../../shared/resource-facets'
import { toggleChoice, updateStart } from './preferences'
import { chip, action, small, muted } from './ui'
export function Interests({ selected, done }: { selected: string[]; done: () => void }) {
  const [draft, set] = useState(selected)
  return (
    <div className="grid gap-3">
      <div>
        <h3 className="font-semibold">What are you interested in?</h3>
        <p className={muted}>
          Choose topics for Start on this device. You can change them anytime.
        </p>
      </div>
      <div className="flex flex-wrap gap-2">
        {topics.map((topic) => (
          <button
            key={topic}
            type="button"
            aria-pressed={draft.includes(topic)}
            className={chip}
            onClick={() => set(toggleChoice(draft, topic))}
          >
            {topic}
          </button>
        ))}
      </div>
      <div className="flex gap-2 flex-wrap">
        <button
          type="button"
          className={action}
          onClick={() => {
            if (updateStart({ interests: draft, welcome: false })) done()
          }}
        >
          Apply interests
        </button>
        <button className={small} type="button" onClick={() => set([])}>
          Clear
        </button>
        <button
          className={small}
          type="button"
          onClick={() => {
            updateStart({ welcome: false })
            done()
          }}
        >
          Skip
        </button>
      </div>
    </div>
  )
}
