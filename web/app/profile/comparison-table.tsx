import { X } from 'lucide-react'
import { dimension } from '../../../shared/resource-facets'
import type { Settings } from './local'
export function ComparisonTable({
  items,
  remove
}: {
  items: Settings['compared']
  remove?: (url: string) => void
}) {
  if (!items.length) return null
  return (
    <div className="mt-4 overflow-x-auto rounded-xl border border-solid border-(--line)">
      <table className="w-full text-sm text-left border-collapse @max-[500px]:[&_td]:min-w-[95px] @max-[500px]:[&_td]:p-2 @max-[500px]:[&_th]:p-2 @max-[500px]:text-xs [&_td]:min-w-40 [&_td]:max-w-64 [&_td]:p-3 [&_th]:p-3 [&_th]:font-medium [&_tr:nth-child(even)]:bg-(--slate-3)">
        <caption className="sr-only">Side-by-side comparison of selected resources</caption>
        <thead>
          <tr>
            <th scope="col" className="sticky left-0 bg-(--slate-2) text-(--soft)">
              Resource
            </th>
            {items.map((r) => (
              <th scope="col" key={r.url}>
                <div className="flex gap-2 justify-between items-center @max-[500px]:flex-col @max-[500px]:items-start @max-[500px]:gap-0">
                  <a
                    className="text-(--accent) hover:underline"
                    href={r.slug ? '/resource/' + r.slug : r.url}
                  >
                    {r.name}
                  </a>
                  {remove && (
                    <button
                      type="button"
                      className="mini"
                      aria-label={'Remove ' + r.name + ' from comparison'}
                      onClick={() => remove(r.url)}
                    >
                      <X />
                    </button>
                  )}
                </div>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {[
            'Price',
            'Access',
            'Setup',
            'Level',
            'Format',
            'Duration',
            'Language',
            'Maintenance',
            'License',
            'Technology',
            'Last access check'
          ].map((field) => (
            <tr key={field}>
              <th
                scope="row"
                className="sticky left-0 bg-(--slate-2) min-w-28 @max-[500px]:min-w-24 wrap-normal text-(--soft)"
              >
                {field}
              </th>
              {items.map((r) => {
                const value =
                  field === 'Price'
                    ? r.price
                    : field === 'Last access check'
                      ? r.checked
                      : dimension(r.labels, field)
                return (
                  <td
                    key={r.url}
                    className={
                      !value || value === 'Unknown' ? 'text-(--soft)' : 'first-letter:uppercase'
                    }
                  >
                    {value || 'Unknown'}
                  </td>
                )
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
