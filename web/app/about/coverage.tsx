'use client'
import { useState } from 'react'
import type { groups as catalogGroups } from './counts'

export function Coverage({ groups }: { groups: typeof catalogGroups }) {
  const [filter, setFilter] = useState('')
  const query = filter.trim().toLowerCase()
  const selected = groups
    .map((group) => ({
      ...group,
      rows: group.rows.filter((row) => (group.name + ' ' + row.name).toLowerCase().includes(query))
    }))
    .filter((group) => group.rows.length)
  const total = selected.reduce((sum, group) => sum + group.rows.length, 0)
  return (
    <section className="my-12" id="coverage">
      <h2 className="text-2xl font-semibold">Resource prices by topic</h2>
      <p className="my-4 max-w-[74ch] text-(--soft)">
        Parent topics include their subtopics. Each topic counts a URL once. The same resource can
        appear in several topics. Free covers the listed material, freemium includes optional paid
        access and paid requires payment. Check cloud and equipment costs separately.
      </p>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <input
          type="search"
          aria-label="Filter topics or categories"
          placeholder="Filter topics or categories"
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
          className="rounded-md border border-solid border-(--line) bg-(--slate-2) p-2"
        />
        <a download href="/about/coverage.json" className="text-(--accent) hover:underline">
          Download topic counts (JSON)
        </a>
      </div>
      <div className="overflow-x-auto">
        <table className="my-3 w-full text-right text-sm tabular-nums [&_th]:py-2 [&_td]:p-2">
          <caption className="py-2 text-left text-(--soft)">
            Current catalog · {total} {total === 1 ? 'topic' : 'topics'}
          </caption>
          <thead>
            <tr>
              <th className="text-left">Topic</th>
              <th>Free</th>
              <th>Freemium</th>
              <th>Paid</th>
            </tr>
          </thead>
          {selected.map((group) => (
            <tbody key={group.path}>
              <tr>
                <th scope="rowgroup" colSpan={4} className="text-left bg-(--slate-2)">
                  <a href={group.path} className="hover:underline">
                    {group.name}
                  </a>
                </th>
              </tr>
              {group.rows.map((r) => (
                <tr key={r.path}>
                  <th scope="row" className="text-left">
                    <a className="hover:underline" href={r.path}>
                      {r.name}
                    </a>
                  </th>
                  <td>{r.free}</td>
                  <td>{r.freemium}</td>
                  <td>{r.paid}</td>
                </tr>
              ))}
            </tbody>
          ))}
        </table>
      </div>
    </section>
  )
}
