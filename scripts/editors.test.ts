import { expect, test } from 'bun:test'
import { tools, workerFor, type Tool } from '../web/app/tools/registry'
import { config } from '../web/app/tools/config'
import { jsonScan, readGrid } from '../web/app/tools/editors/inspect'
import {
  type Draft,
  pack,
  prefs,
  privateTool,
  unpack,
  compatible
} from '../web/app/tools/editors/storage'
import { run as json } from '../web/kit/json'
import { run as records } from '../web/kit/records'
import { run as sheet } from '../web/kit/sheet'
function draft(id: Tool): Draft {
  const args = config[id]
  return {
    mode: args.modes?.[0] ?? '',
    text: args.example,
    other: args.second ?? '',
    options: {},
    flags: 'g',
    files: []
  }
}
for (const [id, , , category] of tools) {
  if (process.env.EDITOR_GROUP && process.env.EDITOR_GROUP !== category) continue
  test(category + ' · ' + id + ' · private defaults and isolated projects', async () => {
    const d = draft(id)
    const p = prefs(id, {
      ...d,
      options: {
        input: 'no',
        other: 'never save',
        precision: '3',
        live: 'off',
        theme: 'private',
        selected: 'private',
        source: 'Image'
      }
    })
    expect(Object.keys(p).sort()).toEqual(['flags', 'mode', 'options'])
    expect(p.options.live ?? '').toBe(privateTool(id) ? '' : 'off')
    expect(p.options.precision ?? '').toBe(['Numbers', 'Units'].includes(category) ? '3' : '')
    expect(p.options.theme).toBeUndefined()
    expect(p.options.selected).toBeUndefined()
    expect(p.options.source).toBeUndefined()
    expect(p.options.input).toBeUndefined()
    expect(p.options.other).toBeUndefined()
    if (privateTool(id)) {
      expect(() => pack(id, d, false)).toThrow()
      return
    }
    const blob = pack(id, d, false)
    expect((await unpack(id, blob, 0, 0)).draft).toEqual(d)
    expect(unpack(id === 'json' ? 'csv' : 'json', blob, 0, 0)).rejects.toThrow()
    if (workerFor(id) === 'lab') expect(config[id].engine).toBeTruthy()
  })
}
test('source inclusion is explicit, binary and size checked', async () => {
  const d = draft('pdf-merge')
  d.files = [new File(['SECRET-SOURCE'], 'a.pdf'), new File(['SECOND'], 'b.pdf')]
  const a = pack('pdf-merge', d, false),
    b = pack('pdf-merge', d, true)
  expect(await a.text()).not.toContain('SECRET-SOURCE')
  const { missing } = await unpack('pdf-merge', a, 1000, 8)
  expect(compatible(missing, d.files)).toBe(true)
  expect(compatible(missing, [])).toBe(false)
  expect(await (await unpack('pdf-merge', b, 1000, 8)).draft.files[1].text()).toBe('SECOND')
  await expect(unpack('pdf-merge', b.slice(0, b.size - 1), 1000, 8)).rejects.toThrow()
})
test('source tree preserves manual fixes, repeated keys, large integers and paths', async () => {
  const x = '{"a/b":{"x":1,"x":9007199254740993}}'
  const s = jsonScan(x)
  expect(s.nodes.filter((n) => n.duplicate).map((n) => x.slice(n.start, n.end))).toEqual([
    '"x":1',
    '"x":9007199254740993'
  ])
  expect(s.nodes.at(-1)?.path).toBe('/a~1b/x')
  expect(jsonScan('{"a":3,}').fix).toBe('{"a":3}')
  expect(json({ ...draft('json'), text: x, mode: 'Minify' })).toBe(x)
  expect(
    await records({ ...draft('json-types'), id: 'json-types', options: { root: 'Person' } })
  ).toStartWith('type Person')
  const out = await records({
    ...draft('json-schema'),
    id: 'json-schema',
    text: '{"a":1,"b":2}',
    options: { optional: 'b' }
  })
  expect(JSON.parse(out).required).toEqual(['a'])
})
test('quoted separators, inconsistent rows, redaction and numbering', () => {
  const s = readGrid('code;label\n001;"a;b"\n002;B')
  expect(s.delimiter).toBe(';')
  expect(s.stats[0].kind).toContain('text')
  expect(readGrid('a,b\n1,2\n3').bad).toBe(2)
  expect(
    sheet({ ...draft('csv-number'), id: 'csv-number', text: 'v\na\nb', options: { step: '3' } })
  ).toContain('4,b')
  expect(
    sheet({ ...draft('csv-redact'), id: 'csv-redact', text: 'name\nhello', options: { keep: '2' } })
  ).toContain('[redacted]lo')
})
import { measurements } from '../web/kit/units'
import { inputScale } from '../web/app/tools/editors/units'
import { changeParam } from '../web/app/tools/editors/web'
import { run as diff } from '../web/kit/diff'
import { run as lines } from '../web/kit/lines'
test('preserve duplicate and empty URL parameters', () => {
  expect(changeParam('?id=a&id=b&other=', 1, 'id', '')).toEqual('?id=a&id=&other=')
})
test('locale specific case and grapheme diff', async () => {
  expect(
    await lines({
      ...draft('case'),
      id: 'case',
      text: 'istanbul',
      mode: 'UPPERCASE',
      options: { locale: 'Turkish' }
    })
  ).toBe('İSTANBUL')
  expect(
    diff({ ...draft('diff'), text: 'a👨‍👩‍👦', other: 'a', options: { format: 'Characters' } })
  ).toContain('1 removed')
})
test('all 66 units convert back without using rounded display values', () => {
  let n = 0
  for (const [id, , , cat] of tools)
    if (cat === 'Units') {
      const modes = config[id].modes!
      for (const { unit, value } of measurements(id, '17.25', modes[0])) {
        expect(modes).toContain(unit)
        expect(measurements(id, String(value), unit)[0].value).toBeCloseTo(17.25, 8)
      }
      n++
    }
  expect(n).toBe(66)
  expect(inputScale('2,500 uF', ['µF'])).toEqual({ value: '2.500', unit: 'µF', ambiguous: true })
  expect(() => measurements('temperature', '-1', 'K')).toThrow()
})
import { interpretations, localInstants } from '../web/app/tools/editors/time'
import { readableColor } from '../web/app/tools/editors/design'
import { run as qr } from '../web/kit/qr-image'
test('Spring gaps, autumn ambiguity, epoch choices', () => {
  expect(localInstants('2024-11-03T01:30', 'America/New_York')).toEqual([
    '2024-11-03T05:30:00.000Z',
    '2024-11-03T06:30:00.000Z'
  ])
  expect(localInstants('2024-03-10T02:30', 'America/New_York')).toEqual([])
  expect(interpretations('1704067200').map((v) => v.iso.slice(0, 4))).toEqual(['2024', '1970'])
})
test('QR ink and SVG output and suggested contrast', () => {
  const v = qr({ ...draft('qr'), options: { format: 'SVG', foreground: '#112233' } })
  expect(atob(v.split(',')[1])).toContain('fill="#112233"')
  expect(readableColor('#ffffff', '#ffffff', 4.5)).toBe('#767676')
})
import { resultRows } from '../web/app/tools/editors/results'
import { extension, zipArtifacts } from '../web/app/tools/editors/export'
import { generatedStyle } from '../web/app/tools/editors/style-preview'
import { unzipSync } from 'fflate'
import { preview } from '../web/kit/cron'
test('result table keeps exact nested tokens and both copies of repeated keys', () => {
  const document = '{"n":0.30,"n":9007199254740993,"container":{"note":"x:y"}}'
  const tree = jsonScan(document).nodes
  expect(document.slice(tree[3].valueStart, tree[3].end)).toBe('{"note":"x:y"}')
  expect(resultRows(document).slice(1, 3)).toEqual([
    ['/n', 'number', '0.30'],
    ['/n', 'number', '9007199254740993']
  ])
  expect(resultRows('[{"a/b":1.00,"x":"a:b"},{"a/b":-0}]')).toEqual([
    ['a/b', 'x'],
    ['1.00', '"a:b"'],
    ['-0', '—']
  ])
})
test('selected files are readable, with safe and unique paths', async () => {
  const blob = await zipArtifacts([
    { name: '../code.py', blob: new Blob(['hi']) },
    { name: 'code.py', blob: new Blob(['new']) }
  ])
  const entries = unzipSync(new Uint8Array(await blob.arrayBuffer()))
  expect(Object.keys(entries)).toEqual(['code.py', '2-code.py'])
  expect(new TextDecoder().decode(entries['2-code.py'])).toBe('new')
  expect(extension('json-python', '', '')).toBe('py')
  expect(extension('csv', 'JSON to CSV', '')).toBe('csv')
  expect(extension('json', 'Validate', 'Valid JSON')).toBe('txt')
})
test('saved choices are scoped to the tool and validated independently of the draft', () => {
  expect(
    prefs('qr', {
      ...draft('qr'),
      options: {
        format: 'SVG',
        scale: '8',
        margin: '4',
        foreground: '#112244',
        background: 'not a color',
        root: 'Secret',
        step: '9'
      }
    }).options
  ).toEqual({ format: 'SVG', scale: '8', margin: '4', foreground: '#112244' })
  expect(
    prefs('hmac', {
      ...draft('hmac'),
      other: '123',
      options: { format: 'SVG', precision: '4', selected: 'hidden' }
    }).options
  ).toEqual({})
  expect(
    prefs('image-compress', { ...draft('image-compress'), other: '73' }).options.adjustment
  ).toBe('73')
  expect(prefs('json', { ...draft('json'), other: '88' }).options).toEqual({})
})
test('named zone cron skips the gap and returns both sides of an overlap', () => {
  const zone = 'America/New_York'
  const run = preview('30 1 * * *', false, Date.parse('2026-11-01T04:00Z'), zone)
  expect(run.split('\n').slice(0, 2)).toEqual([
    '2026-11-01 01:30 America/New_York · 2026-11-01T05:30:00.000Z',
    '2026-11-01 01:30 America/New_York · 2026-11-01T06:30:00.000Z'
  ])
  expect(preview('30 2 * * *', false, Date.parse('2026-03-08T05:00Z'), zone)).not.toContain(
    '2026-03-08'
  )
})
for (const [id, , , cat] of tools) {
  if (cat === 'Design' && ['styles', 'design'].includes(workerFor(id)) && id !== 'color-random')
    test('Generated design preview · ' + id, () => {
      expect(generatedStyle({ ...draft(id), id }).value).toBeTruthy()
    })
}
import { renderToStaticMarkup } from 'react-dom/server'
import { createElement } from 'react'
import type { Editor } from '../web/app/tools/editors/session'
import { Data } from '../web/app/tools/editors/data'
import Code from '../web/app/tools/editors/code'
import Files from '../web/app/tools/editors/files'
import Text from '../web/app/tools/editors/text'
import Numbers from '../web/app/tools/editors/numbers'
import Web from '../web/app/tools/editors/web'
import Images from '../web/app/tools/editors/images'
import Units from '../web/app/tools/editors/units'
import Create from '../web/app/tools/editors/create'
import Design from '../web/app/tools/editors/design'
import Encoding from '../web/app/tools/editors/encoding'
import Time from '../web/app/tools/editors/time'
const categories = {
  Data,
  Code,
  Files,
  Text,
  Numbers,
  Web,
  Images,
  Units,
  Create,
  Design,
  Encoding,
  Time
}
function renderControls(id: Tool, category: keyof typeof categories, draft: Draft) {
  const unexpected = (): never => {
    throw Error('Rendering an editor cannot change state.')
  }
  const props: Editor = {
    ...draft,
    id,
    busy: false,
    revision: 0,
    missing: [],
    warning: '',
    limit: 0,
    count: 0,
    epoch: { current: 0 },
    undo: undefined,
    edit: unexpected,
    select: unexpected,
    accept: unexpected,
    reset: unexpected,
    warn: unexpected,
    set: unexpected,
    restore: unexpected,
    forget: unexpected
  }
  return renderToStaticMarkup(createElement(categories[category], { e: props }))
}

import { choices } from '../web/app/tools/editors/choices'
import { run as models } from '../web/kit/models'
import { run as documents } from '../web/kit/documents'
import { run as xml } from '../web/kit/xml'
import { run as grid } from '../web/kit/grid'
import { run as formats } from '../web/kit/formats'
import { scheduleRows } from '../web/app/tools/editors/reports'
const manual = ['mermaid', 'mermaid-iframe', 'mermaid-presentation', 'favicon-pack']
for (const [id, , , cat] of tools) {
  if (process.env.EDITOR_GROUP && cat !== process.env.EDITOR_GROUP) continue
  if (manual.includes(id)) continue
  test(cat + ' · ' + id + ' · render sample, empty input and malformed input', () => {
    const d = draft(id)
    const html = renderControls(id, cat, d)
    expect(html).toMatch(/<(?:button|input|table|select|textarea)\b/)
    expect(html).not.toContain('value="NaN"')
    for (const text of ['', '??<&"𐐷\t\n-1,0']) {
      const result = renderControls(id, cat, {
        ...d,
        text,
        other: '',
        mode: config[id].modes?.at(-1) ?? ''
      })
      expect(result).not.toContain('value="NaN"')
    }
  })
  const choice = choices[id]
  if (choice)
    test('Editor choices · ' + id, async () => {
      const d = draft(id)
      const run = (
        { records, models, documents, xml, grid, sheet, formats } as Record<
          string,
          typeof documents
        >
      )[workerFor(id)]
      expect(run).toBeDefined()
      const outputs = new Set<string>()
      for (const v of choice.slice(2)) {
        const options = { [choice[0]]: v }
        expect(prefs(id, { ...d, options }).options).toEqual(options)
        const result = await run({ ...d, id, options })
        expect(typeof result).toBe('string')
        outputs.add(result)
      }
      if (workerFor(id) === 'models') expect(outputs.size).toBe(choice.length - 2)
    })
}
test('table selection preserves aliases, sort priority, null filling and last occurrence', async () => {
  const text = '[{"city":"x","n":9},{"city":"x","n":1},{"city":"y","n":2}]'
  const transform = async (id: Tool, other: string, options: Draft['options'] = {}) =>
    JSON.parse(await documents({ ...draft(id), text, id, other, options }))
  expect((await transform('json-order', 'city\nn')).map((r: { n: number }) => r.n)).toEqual([
    1, 9, 2
  ])
  expect(await transform('json-filter', 'city="x"\nn=1')).toEqual([{ city: 'x', n: 1 }])
  expect(await transform('json-unique', '', { uniqueKey: 'city', retain: 'Last' })).toEqual([
    { city: 'x', n: 1 },
    { city: 'y', n: 2 }
  ])
  expect(
    JSON.parse(
      await records({ ...draft('json-pick'), id: 'json-pick', text, other: 'n as score,city' })
    )[0]
  ).toEqual({ score: 9, city: 'x' })
  expect(
    JSON.parse(
      await documents({
        ...draft('json-transpose'),
        text: '[{"a":1},{"b":2}]',
        id: 'json-transpose',
        options: { missing: 'Null' }
      })
    )
  ).toEqual({ a: [1, null], b: [null, 2] })
})
test('named zone calendar keeps repeated local times distinct', () => {
  const zone = 'America/New_York'
  const times = scheduleRows(
    preview('30 1 * * *', false, Date.parse('2026-11-01T04:00Z'), zone),
    zone
  )
  expect(times[0][1].length).toBe(2)
  expect(new Set(times[0][1]).size).toBe(2)
})
test('XML tag and HTML caption controls escape untrusted input', () => {
  const d = { ...draft('csv-xml'), id: 'csv-xml' }
  expect(sheet({ ...d, options: { root: 'catalog', node: 'item' } })).toContain(
    '<catalog>\n  <item>'
  )
  expect(() => sheet({ ...d, options: { root: 'xx>outside' } })).toThrow()
  expect(sheet({ ...d, id: 'csv-html', options: { caption: '<img>' } })).toContain(
    '<caption>&lt;img&gt;'
  )
})
import { repairChanges, repairSelection } from '../web/app/tools/editors/repairs'
import { orderedGroups, queryDepth, sqliteTable } from '../web/app/tools/editors/sqlite'

test('review JSON edits individually and leave declined source ranges untouched', async () => {
  const text = "{name:'Ada',n:9007199254740993,n:0.10,}"
  const target = await documents({ ...draft('json-repair'), text, id: 'json-repair' })
  expect(target).toBe('{"name":"Ada","n":9007199254740993,"n":0.10}')
  const changes = repairChanges(text, target)!
  expect(changes.length).toBe(5)
  expect(repairSelection(text, changes, new Set())).toBe(target)
  expect(repairSelection(text, changes, new Set([1]))).toBe(
    '{"name":\'Ada\',"n":9007199254740993,"n":0.10}'
  )
  expect(repairSelection(text, changes, new Set(changes.map((_, i) => i)))).toBe(text)
  for (const [a, b] of [
    ['[1,2', '[1,2]'],
    ['{a:2}', '{"a":2}'],
    ['', 'null'],
    ['1', ''],
    [' 𝒜 \n', ' 𝒜! \n'],
    ['{"x":1,}', '{"x":1}']
  ]) {
    const edits = repairChanges(a, b)!
    expect(repairSelection(a, edits, new Set())).toBe(b)
    expect(repairSelection(a, edits, new Set(edits.map((_, i) => i)))).toBe(a)
  }
  expect(repairChanges('{a:1}'.repeat(5000), '{}')).toBeDefined()
  expect(repairChanges('a,'.repeat(3000), 'b,'.repeat(3000))).toBeUndefined()
})
test('SQLite relationship order, cell boundaries and nested query steps', () => {
  const keys = orderedGroups(
    [
      { id: 0, seq: 1, from: 'region' },
      { id: 1, seq: 0, from: 'label' },
      { id: 0, seq: 0, from: 'code' }
    ],
    'id',
    'seq'
  )
  expect(keys[0].entries.map((r) => r.from)).toEqual(['code', 'region'])
  expect(keys[1].entries[0].from).toBe('label')
  const rows = [
    { id: 7, parent: 0 },
    { id: 8, parent: 7 },
    { id: 9, parent: 8 }
  ]
  expect(queryDepth(rows[2], rows)).toBe(2)
  expect(
    sqliteTable({
      columns: ['id', 'label'],
      rows: [{ id: '9007199254740993', label: 'ab\tcd\nef' }]
    })
  ).toEqual([
    ['id', 'label'],
    ['9007199254740993', 'ab\tcd\nef']
  ])
})
