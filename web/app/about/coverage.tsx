'use client'
import { useState } from 'react'
export function Coverage({
  rows
}: {
  rows: { name: string; path: string; free: number; freemium: number; paid: number }[]
}) {
  const [filter, setFilter] = useState('')
  const selected = rows.filter((row) =>
    row.name.toLowerCase().includes(filter.toLowerCase().trim())
  )
  return (
    <section className="my-12" id="coverage">
      <h2 className="text-2xl font-semibold">Where can I practise for free?</h2>
      <p className="my-4 max-w-[74ch] text-(--soft)">
        Each topic counts a URL once. The same resource can appear in several topics. Free covers
        the listed material, freemium includes optional paid access and paid requires payment. Check
        cloud and equipment costs separately.
      </p>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <input
          type="search"
          aria-label="Filter topics"
          placeholder="Filter topics"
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
            Current catalog · {selected.length} topics
          </caption>
          <thead>
            <tr>
              <th className="text-left">Topic</th>
              <th>Free</th>
              <th>Freemium</th>
              <th>Paid</th>
            </tr>
          </thead>
          <tbody>
            {selected.map((r) => (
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
        </table>
      </div>
    </section>
  )
}
