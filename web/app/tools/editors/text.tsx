import { useState } from 'react'
import { Grid, Row, Pick, Toggle } from './controls'
import type { Editor } from './session'
import { field } from '../../start/ui'

export default function Text({ e }: { e: Editor }) {
  const { text, id, other } = e
  const [look, find] = useState('')
  if (text.length > 50000)
    return <p>Full processing is available. Shorten the input to inspect individual characters.</p>
  const words = text.match(/[\p{L}\p{N}][\p{L}\p{N}\p{M}'’-]*/gu) ?? []
  const list = text.split('\n')
  const graphemes = [...new Intl.Segmenter(undefined, { granularity: 'grapheme' }).segment(text)]
  const hidden = [...text.matchAll(/[\u00a0\u00ad\u200b-\u200f\u202a-\u202e\u2060\ufeff]/g)]
  const unique = new Set(words),
    sample = [...unique].slice(0, 10)
  const term = ['text-occurrences', 'filter-lines', 'text-grep', 'replace'].includes(id)
    ? other.split('\n')[0]
    : look
  const matches: number[] = []
  if (term)
    for (
      let start = text.indexOf(term);
      start !== -1 && matches.length < 30;
      start = text.indexOf(term, start + 1)
    )
      matches.push(start)
  return (
    <>
      {id === 'diff' && (
        <Toggle e={e} name="format" label="Compare" values={['Lines', 'Words', 'Characters']} />
      )}
      {id === 'case' && (
        <Toggle e={e} name="locale" label="Case rules" values={['Default', 'Turkish']} />
      )}
      {text && (
        <>
          <p>
            {graphemes.length} graphemes · {[...text].length} code points · {words.length} words ·{' '}
            {unique.size} distinct · {list.length} lines
          </p>
          {list.length > 1 && (
            <Row>
              {list.length > new Set(list).size && (
                <Pick onClick={() => e.edit({ text: [...new Set(list)].join('\n') })}>
                  Remove {list.length - new Set(list).size} repeated lines
                </Pick>
              )}
              {list.some((s) => !s.trim()) && (
                <Pick onClick={() => e.edit({ text: list.filter((s) => s.trim()).join('\n') })}>
                  Remove blank lines
                </Pick>
              )}
              {list.some((s) => s !== s.trim()) && (
                <Pick onClick={() => e.edit({ text: list.map((x) => x.trim()).join('\n') })}>
                  Trim each line
                </Pick>
              )}
            </Row>
          )}
          {!!hidden.length && (
            <Row>
              <span>{hidden.length} invisible characters</span>
              {hidden.slice(0, 6).map((m) => (
                <Pick key={m.index} onClick={() => e.select(m.index)}>
                  U+{m[0].charCodeAt(0).toString(16).toUpperCase()} · {m.index + 1}
                </Pick>
              ))}
            </Row>
          )}
          {['text-occurrences', 'filter-lines', 'text-grep', 'replace'].includes(id) ? (
            <Row>
              {sample.map((w) => (
                <Pick
                  key={w}
                  onClick={() =>
                    e.edit({
                      other: id === 'replace' ? w + '\n' + (other.split('\n')[1] ?? '') : w
                    })
                  }
                >
                  {w}
                </Pick>
              ))}
            </Row>
          ) : (
            <input
              className={field}
              type="search"
              aria-label="Find literal in input"
              value={look}
              placeholder="Find in input…"
              onChange={(ev) => find(ev.target.value)}
            />
          )}
          {term && (
            <Row>
              {matches.length ? 'Jump to character' : 'No exact matches'}
              {matches.map((i) => (
                <Pick key={i} onClick={() => e.select(i, i + term.length)}>
                  {i + 1}
                </Pick>
              ))}
            </Row>
          )}
          <details>
            <summary className="cursor-pointer mb-2">Grapheme inspector · first 100</summary>
            <Grid
              rows={[
                ['Character', 'Unicode', 'Bytes'],
                ...graphemes
                  .slice(0, 100)
                  .map(({ segment: s }) => [
                    JSON.stringify(s),
                    [...s]
                      .map((c) => 'U+' + c.codePointAt(0)!.toString(16).toUpperCase())
                      .join(' '),
                    String(new TextEncoder().encode(s).length)
                  ])
              ]}
              cell={(i) => {
                const x = graphemes[i - 1]
                e.select(x.index, x.index + x.segment.length)
              }}
            />
          </details>
        </>
      )}
    </>
  )
}
