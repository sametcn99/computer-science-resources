import { inflateSync } from 'node:zlib'
import { artwork, initial, initials } from '../web/app/tools/favicon-art'
import { defaults as icons, presets, plan } from '../web/app/tools/favicon-package'
import { defaults, embed, viewerURL, snapshot } from '../web/app/tools/mermaid-embed'
import { run as generators } from '../web/kit/generators'
import { tools, workerIds, toolIds } from '../web/app/tools/registry'
import { run as records } from '../web/kit/records'
import { run as codec } from '../web/kit/codec'
import { run as tables } from '../web/kit/tables'
import { run as calendar } from '../web/kit/calendar'
import { run as design } from '../web/kit/design'
import { run as lines } from '../web/kit/lines'
import { run as web } from '../web/kit/browser-tools'
import { run as numbers } from '../web/kit/maths'
import { run as units } from '../web/kit/units'
import { run as formats } from '../web/kit/formats'
import { expect, test } from 'bun:test'
import { run as json } from '../web/kit/json'
import { run as timestamp } from '../web/kit/timestamp'
import { run as uuid } from '../web/kit/uuid'
import { run as base64 } from '../web/kit/base64'
import { run as url } from '../web/kit/url'
import { run as jwt } from '../web/kit/jwt'
import { run as diff } from '../web/kit/diff'
import { run as base } from '../web/kit/base'
import { preview } from '../web/kit/cron'
import { color } from '../web/kit/color'
import { run as regex } from '../web/kit/regex'
import { config } from '../web/app/tools/config'
const input = (text: string, mode = '', other = '', flags = 'g') => ({ text, mode, other, flags })
test('format without losing integer precision, escapes, duplicate keys or data', () => {
  const literal =
    '{"n":9007199254740993,"n":-0,"str":"hello, [ ] \\"hey\\" ☕","ok":[true,null,{},[]]}'
  const pretty = json(input(literal))
  expect(pretty).toContain('9007199254740993')
  expect(pretty).toContain('  "n": -0')
  expect(json(input(pretty, 'Minify'))).toBe(literal)
  expect(json(input(literal, 'Validate'))).toBe('Valid JSON')
  for (const s of ['{', 'NaN', '{"test"}', '[1,]']) expect(() => json(input(s))).toThrow()
  expect(() => json(input('['.repeat(270) + ']'.repeat(270)))).toThrow()
})
test('timestamps handle offsets, milliseconds, the epoch and invalid days', () => {
  expect(timestamp(input('0', 'Seconds'))).toContain('1970-01-01T00:00:00.000Z')
  expect(timestamp(input('-1', 'Milliseconds'))).toContain('1969-12-31T23:59:59.999Z')
  expect(timestamp(input('2000-02-29T12:00:00+03:00', 'ISO date'))).toContain(
    '2000-02-29T09:00:00.000Z'
  )
  expect(() => timestamp(input('2027-02-29', 'ISO date'))).toThrow()
  expect(() => timestamp(input('invalid', 'Milliseconds'))).toThrow()
})
test('UUID v4 and converters handle non-ASCII and malformed data', () => {
  const ids = uuid(input('100')).split('\n')
  expect(new Set(ids).size).toBe(100)
  for (const id of ids)
    expect(id).toMatch(/^[\da-f]{8}-[\da-f]{4}-4[\da-f]{3}-[89ab][\da-f]{3}-[\da-f]{12}$/)
  expect(() => uuid(input('101'))).toThrow()
  for (const value of ['', 'C++ & Go / Redis?', 'İstanbul → 東京 🐈', '\ufeffstarts with a BOM']) {
    expect(base64(input(base64(input(value)), 'Decode'))).toBe(value)
    expect(url(input(url(input(value)), 'Decode'))).toBe(value)
  }
  expect(() => base64(input('***', 'Decode'))).toThrow()
  expect(() => url(input('%', 'Decode'))).toThrow()
  expect(jwt(input(config.jwt.example))).toContain('Signature unverified')
  expect(jwt(input(config.jwt.example))).toContain('example')
  expect(() => jwt(input('bad.token'))).toThrow()
  expect(() => jwt(input('fake.not-json.bad'))).toThrow()
})
test('diff, arbitrary-precision bases and bounded regex output', () => {
  expect(diff(input('one\ntwo', '', 'one\nthree'))).toContain('- two\n+ three')
  expect(diff(input('a ', 'Ignore outer spaces', 'a'))).toBe('No differences')
  expect(() => diff(input('a\n'.repeat(2000), '', 'b\n'.repeat(2000)))).toThrow()
  expect(base(input('20000000000001', '16'))).toContain('Base 10  9007199254740993')
  expect(base(input('-101', '2'))).toContain('Base 10  -5')
  expect(() => base(input('2', '2'))).toThrow()
  expect(regex(input('(?<a>ab)', '', 'ABab', 'gi'))).toContain('Index 2')
  expect(regex(input('(?:)', '', 'a'.repeat(300)))).toContain('truncated')
  expect(() => regex(input('[', '', 'test'))).toThrow()
})
test('five-field cron accounts for local DST, UTC, invalid lists and leap days', () => {
  const utc = Date.parse('2026-01-01T00:00Z')
  expect(preview('0 0 29 feb *', true, utc)).toContain('2028-02-29T00:00')
  expect(preview('0 0 31 2 *', true, utc)).toContain('No occurrences')
  expect(preview('*/15 9 * JAN MON-FRI', true, utc).split('\n')[1]).toBe('2026-01-01T09:15:00.000Z')
  for (const expression of ['bad', '* * * * 9', '*/0 * * * *', '0 0 31 13 *', '0 12 1-0 * *'])
    expect(() => preview(expression, true, utc)).toThrow()
  if (Intl.DateTimeFormat().resolvedOptions().timeZone === 'America/New_York') {
    const fall = preview('30 1 * * *', false, Date.parse('2026-11-01T04:00Z')).split('\n')
    expect(new Date(fall[1]).valueOf() - new Date(fall[0]).valueOf()).toBe(3600000)
    expect(preview('30 2 * * *', false, Date.parse('2026-03-08T05:00Z'))).not.toContain('Mar 08')
  }
})
test('CSS color conversions preserve alpha and grayscale', () => {
  expect(color(255, 0, 0, 128)).toContain('#ff000080')
  expect(color(0, 255, 0, 255)).toContain('hsl(120 100% 50%)')
  expect(color(0, 0, 0, 0)).toContain('hsl(0 0% 0% / 0)')
})
function task(id: string, text: string, mode = '', other = '') {
  return { id, ...input(text, mode, other) }
}
test('every toolbox page has a unique id, a sample and an existing worker bundle', async () => {
  expect(new Set(toolIds).size).toBe(tools.length)
  for (const [id] of tools) expect(config[id].example).toBeTruthy()
  for (const worker of workerIds)
    expect(await Bun.file('web/kit/' + worker + '.ts').exists()).toBe(true)
})
test('Unicode text, codecs and padding round trips', async () => {
  for (const id of [
    'base32',
    'base64url',
    'hex',
    'binary',
    'decimal',
    'unicode',
    'unicode-escape',
    'data-uri'
  ]) {
    const raw = 'İstanbul ✨ 你好'
    const value = await codec(task(id, raw, 'Encode'))
    expect(await codec(task(id, value, 'Decode'))).toBe(raw)
  }
  expect(codec(task('base32', 'foobar', 'Encode'))).toBe('MZXW6YTBOI======')
  expect(() => codec(task('base32', 'AB', 'Decode'))).toThrow()
  expect(() => codec(task('binary', '011', 'Decode'))).toThrow()
  expect(lines(task('reverse', 'A👩‍💻', 'Graphemes'))).toBe('👩‍💻A')
  expect(lines(task('replace', '123123', '', '123\n$&'))).toBe('$&$&')
  expect(() => lines(task('repeat', 'a'.repeat(10000), 'Lines', '10000'))).toThrow()
})
test('JSON pointer tokens, merge patch, unknown properties and structured formats', async () => {
  expect(records(task('json-pointer', '{"a/b":{"~key":[1]}}', '', '/a~1b/~0key/0'))).toBe('1')
  expect(() => records(task('json-pointer', '{}', '', '/toString'))).toThrow()
  expect(() => records(task('json-pointer', '[1]', '', '/01'))).toThrow()
  expect(() => records(task('json-sort', '{"n":9007199254740993}'))).toThrow()
  expect(
    JSON.parse(await records(task('json-merge', '{"one":1,"v":[1]}', '', '{"one":null,"v":[2]}')))
  ).toEqual({ v: [2] })
  expect(records(task('json-sort', '{"1":1,"2":2}', 'Descending'))).toStartWith('{\n  "2"')
  expect(() => formats(task('yaml', 'a: 1\na: 2', 'YAML to JSON'))).toThrow()
  expect(JSON.parse(await formats(task('toml', '[a]\nb = 5', 'TOML to JSON')))).toEqual({
    a: { b: 5 }
  })
  const csv = 'a,b\r\n"x,y","quote ""here"""\r\nsecond,"line\nbreak"'
  const data = await tables(task('csv', csv, 'CSV to JSON'))
  expect(JSON.parse(data)[1].b).toBe('line\nbreak')
  expect(tables(task('csv', data, 'JSON to CSV'))).toBe(csv)
  expect(() => tables(task('csv', 'a,a\n1,2', 'CSV to JSON'))).toThrow()
  expect(() => tables(task('csv', 'a,b\n1', 'CSV to JSON'))).toThrow()
})
test('calendar, subnet, color thresholds and generated samples', async () => {
  expect(calendar(task('week', '2027-01-01'))).toStartWith('2026-W53')
  expect(calendar(task('date-diff', '2024-02-28', '', '2024-03-01'))).toStartWith('2 days')
  expect(() => calendar(task('ordinal', '2026-02-29'))).toThrow()
  expect(web(task('cidr', '192.0.2.13/27'))).toContain('192.0.2.31')
  expect(web(task('ipv4', '4294967295'))).toContain('255.255.255.255')
  expect(web(task('chmod', '755'))).toBe('rwxr-xr-x')
  expect(JSON.parse(await web(task('params', 'a=b&a=c')))).toEqual({ a: ['b', 'c'] })
  expect(design(task('contrast', '#000', '', '#fff'))).toContain('21.000:1')
  expect(design(task('contrast', '#777', '', '#fff'))).toContain('Below AA')
  expect(generators(task('ulid', '2'))).toMatch(/^[0-7][A-Z0-9]{25}\n[0-7][A-Z0-9]{25}$/)
  expect(numbers(task('roman', 'MCMXCIX'))).toBe('1999')
  expect(numbers(task('matrix', '1 2\n3 4', 'Multiply', '2 0\n0 2'))).toBe('2 4\n6 8')
  expect(units(task('temperature', '32', '°F'))).toContain('°C        0')
  expect(units(task('bytes', '1', 'MiB'))).toContain('B         1048576')
  expect(() => units(task('temperature', '-1', 'K'))).toThrow()
})
import { run as docs } from '../web/kit/documents'
import { run as sheet } from '../web/kit/sheet'
import { run as prettyCode } from '../web/kit/pretty'
import { run as xml } from '../web/kit/xml'
import { run as files } from '../web/kit/files'
import { run as bytestrings } from '../web/kit/bytestrings'
import { run as clockwork } from '../web/kit/clockwork'
import { run as webfiles } from '../web/kit/webfiles'
import { run as samples } from '../web/kit/samples'
import { run as algorithms } from '../web/kit/algorithms'
import { run as styles } from '../web/kit/styles'
import { run as words } from '../web/kit/words'

test('JSON repair, pointer escaping and key collisions', async () => {
  expect(JSON.parse(await docs(task('json-repair', "{a:'hello',}")))).toEqual({ a: 'hello' })
  expect(JSON.parse(await docs(task('json-diff', '{"a/b~":1}', '', '{"a/b~":2}')))).toEqual([
    { op: 'replace', path: '/a~1b~0', value: 2 }
  ])
  expect(await docs(task('json-rename', '{"v":1}', '', '{"v":"__proto__"}'))).toContain(
    '"__proto__": 1'
  )
  expect(() => docs(task('json-rename', '{"a":1,"b":2}', '', '{"a":"b"}'))).toThrow()
})
test('CSV keeps quoted newlines, left-joins missing rows and guards ambiguous keys', () => {
  const s = 'id,name\n1,"Ana,\nLee"\n2,Bo'
  expect(sheet(task('csv-join', s, 'Left join', 'id,n\n1,12'))).toBe(
    'id,name,n\n1,"Ana,\nLee",12\n2,Bo,'
  )
  expect(() => sheet(task('csv-join', s, 'Inner join', 'id,n\n1,1\n1,2'))).toThrow()
  expect(sheet(task('csv-formula', 'a,b\n1, =1+2'))).toContain("' =1+2")
  expect(sheet(task('csv-html', 'a,b\n1,<b>'))).toContain('&lt;b&gt;')
})
test('XML escapes and rejects DTDs, code formatting parses without executing', async () => {
  const s = '<x a="&">é</x>'
  expect(xml(task('xml-escape', xml(task('xml-escape', s, 'Escape')), 'Unescape'))).toBe(s)
  expect(() => xml(task('xml', '<!DOCTYPE demo><demo/>'))).toThrow()
  expect(() => xml(task('xml', '<a></b>'))).toThrow()
  expect(await prettyCode(task('javascript', 'const x={foo:1}'))).toBe('const x = { foo: 1 };\n')
})
test('file workers distinguish raw bytes, UTF-8 and local text', async () => {
  expect(await files(task('file-crc', '123456789'))).toBe('cbf43926')
  expect(await files(task('file-adler', 'Wikipedia'))).toBe('11e60398')
  const file = new File([new Uint8Array([255, 0, 1])], 'example.bin')
  expect(await files({ ...task('file-base64', 'ignored'), file })).toBe('/wAB')
  expect(await files({ ...task('file-utf8', 'ignored'), file })).toBe('Invalid UTF-8')
  expect(await files(task('file-recover', '/wAB'))).toBe(
    'data:application/octet-stream;base64,/wAB'
  )
})
test('text codecs preserve whitespace, BOM, supplementary characters and Unicode', async () => {
  const value = '\uFEFF  Grüße 🌿 İstanbul\t\n'.repeat(12)
  for (const id of ['quoted-printable', 'octal', 'utf16', 'gzip-text']) {
    const out = await bytestrings(task(id, value, 'Encode'))
    if (id === 'quoted-printable')
      expect(out.split('\r\n').every((line) => line.length <= 76)).toBe(true)
    expect(await bytestrings(task(id, out, id === 'gzip-text' ? 'Decompress' : 'Decode'))).toBe(
      value
    )
  }
  expect(await bytestrings(task('byte-swap', 'AA BB CC DD', '', '2'))).toBe('BB AA DD CC')
  expect(words(task('string-distance', 'kitten', '', 'sitting'))).toBe('3')
})
test('day boundaries, leap years, serial dates and night shifts', () => {
  expect(clockwork(task('business-days', '2027-01-01', '', '2027-01-04'))).toBe('1')
  expect(clockwork(task('workday', '2027-01-04', '', '-1'))).toBe('2027-01-01')
  expect(clockwork(task('excel-date', '61', 'To date'))).toBe('1900-03-01')
  expect(clockwork(task('excel-date', '1900-02-28', 'To serial'))).toBe('59')
  expect(() => clockwork(task('excel-date', '60', 'To date'))).toThrow()
  expect(() => clockwork(task('workday', '2027-02-29', '', '2'))).toThrow()
  expect(clockwork(task('ordinal-date', '2000-060'))).toBe('2000-02-29')
  expect(clockwork(task('julian-date', '2000-01-01T12:00:00Z', 'To Julian'))).toBe('2451545')
  expect(clockwork(task('sum-time', '23:01:59\n01:02:02'))).toBe('24:04:01')
})
test('web generators escape links, validate schemes and format IPv6 and UUIDs', () => {
  expect(webfiles(task('sitemap', 'https://example.com/?a=1&b=2'))).toContain('?a=1&amp;b=2')
  expect(() => webfiles(task('canonical', 'javascript:alert(0)'))).toThrow()
  expect(webfiles(task('ipv6', '::1', 'Expanded'))).toBe('0000:0000:0000:0000:0000:0000:0000:0001')
  expect(samples(task('uuid7', '1'))).toMatch(
    /^[\da-f]{8}-[\da-f]{4}-7[\da-f]{3}-[89ab][\da-f]{3}-[\da-f]{12}$/
  )
})
test('algorithm traces, signed boundaries, color and unit conversions', () => {
  expect(algorithms(task('binary-search', '1 3 5', '', '4'))).toContain('Insert at index 2')
  expect(() => algorithms(task('binary-search', '3 2', '', '2'))).toThrow()
  for (let n = -128; n <= 127; n++) {
    const bits = algorithms(task('signed-bits', String(n), 'To bits', '8'))
    expect(algorithms(task('signed-bits', bits, 'From bits', '8'))).toBe(String(n))
  }
  expect(() => algorithms(task('signed-bits', '128', 'To bits', '8'))).toThrow()
  for (const color of ['#000000', '#ffffff', '#38bfa4', '#f00abb']) {
    for (const k of ['hsv', 'cmyk']) {
      const value = styles(task(k, color, 'HEX to ' + k.toUpperCase()))
      expect(styles(task(k, value, k.toUpperCase() + ' to HEX'))).toBe(color)
    }
  }
  expect(units(task('voltage', '1', 'V'))).toMatch(/mV\s+1000\b/)
})
test('Mermaid Viewer preserves UTF-8 and emits only changed options', () => {
  const source = 'flowchart LR\nİstanbul --> 東京'
  const url = new URL(viewerURL(source, defaults))
  expect(url.origin + url.pathname).toBe('https://mermaid.sametcc.me/iframe')
  expect([...url.searchParams.keys()]).toEqual(['diagram'])
  const payload = url.searchParams.get('diagram')!
  expect(payload).toMatch(/^[a-zA-Z0-9_-]+$/)
  expect(inflateSync(Buffer.from(payload, 'base64url')).toString()).toBe(source)
  const options = {
    ...defaults,
    background: '#123456',
    initialZoom: 1.5,
    minZoom: 0.25,
    enableZoom: false,
    enablePan: false,
    enablePinch: false
  }
  const params = new URL(viewerURL(source, options)).searchParams
  for (const key of [
    'background',
    'initialZoom',
    'minZoom',
    'enableZoom',
    'enablePan',
    'enablePinch'
  ] as const)
    expect(params.get(key)).toBe(String(options[key]))
})
test('Portable iframe escapes both HTML layers and has no hosted dependency', () => {
  const opts = { ...defaults, title: 'A & "B" <label>', responsive: false, width: 420 }
  const markup = embed(opts, snapshot(opts, 'data:image/svg+xml;base64,QQ=='), false)
  expect(markup).toContain('sandbox="" srcdoc=')
  expect(markup).toContain('width="420"')
  expect(markup).toContain('&amp;quot;B&amp;quot;')
  expect(markup).not.toContain('<label>')
  expect(markup).not.toContain('mermaid.sametcc.me')
})

import { extraTools } from '../web/app/tools/extra-registry'
import { run as wire } from '../web/kit/wire'
import { run as grid } from '../web/kit/grid'
import { run as models } from '../web/kit/models'
import { run as requests } from '../web/kit/requests'
import { run as editing } from '../web/kit/editing'
import { run as metrics } from '../web/kit/metrics'
import { run as planning } from '../web/kit/planning'
import { run as devops } from '../web/kit/devops'
import { run as fixtures } from '../web/kit/fixtures'
import { run as addresses } from '../web/kit/addresses'
import { analyze } from '../web/engines/graph-analysis'

test('new standard tool examples execute, active engines have local entries', async () => {
  const workers = {
    wire,
    grid,
    models,
    requests,
    editing,
    metrics,
    planning,
    devops,
    fixtures,
    addresses,
    units
  }
  const engines = new Set<string>()
  for (const [id, , , , worker] of extraTools) {
    const { example, modes, second, engine } = config[id]
    if (worker === 'lab') {
      expect(engine).toBeTruthy()
      engines.add(engine!)
    } else {
      expect(engine).toBeUndefined()
      const value = await workers[worker](task(id, example, modes?.[0], second))
      expect(value.length).toBeGreaterThan(0)
      expect(value.length).toBeLessThanOrEqual(1000000)
    }
  }
  for (const name of engines)
    expect(await Bun.file('web/engines/' + name + '.js').exists()).toBe(true)
})

test('binary alphabets keep leading zeroes, exact integers and canonical vectors', () => {
  const value = '\0\0İstanbul 👋'
  for (const id of [
    'base58',
    'base36',
    'base32hex',
    'crockford',
    'base45',
    'ascii85',
    'netstring',
    'utf32',
    'unicode-points',
    'mime-word'
  ]) {
    expect(wire(task(id, wire(task(id, value, 'Encode')), 'Decode'))).toBe(value)
  }
  expect(wire(task('base45', 'AB', 'Encode'))).toBe('BB8')
  expect(wire(task('ascii85', 'Hello, world!', 'Encode'))).toBe('87cURD_*#TDfTZ)+T')
  expect(wire(task('z85', 'abcd', 'Encode'))).toBe('vpA.S')
  expect(wire(task('varint', '300', 'Encode'))).toBe('ac02')
  expect(wire(task('varint', 'ffffffffffffffffff01', 'Decode'))).toBe('18446744073709551615')
  expect(() => wire(task('varint', '80', 'Decode'))).toThrow()
  expect(() => wire(task('netstring', '2:abc,', 'Decode'))).toThrow()
  expect(wire(task('zigzag', '-1', 'Encode'))).toBe('1')
  expect(wire(task('base64-hex', 'AAH/', 'Base64 to hex'))).toBe('0001ff')
  expect(wire(task('shell-quote', "a'b"))).toBe("'a'\\''b'")
})

test('table expansion, safe column selection and model syntax', () => {
  expect(grid(task('csv-pivot', config['csv-pivot'].example, 'Sum', 'team,day,score'))).toBe(
    'team,Mon,Tue\nA,14,5\nB,,9'
  )
  expect(grid(task('csv-fill', 'a,b\n1,\n,2', 'Backward'))).toBe('a,b\n1,2\n,2')
  expect(grid(task('csv-stack', 'a,b\n1,2', '', 'c,b\n4,3'))).toBe('a,b,c\n1,2,\n,3,4')
  expect(() => grid(task('csv-rename', 'a,b\nx,y', '', '{"a":"b"}'))).toThrow()
  const geo = grid(task('csv-geo', 'city,lat,lon\nLondon,51.5,-0.12', '', 'lat,lon'))
  expect(JSON.parse(geo).features[0].geometry.coordinates).toEqual([-0.12, 51.5])
  expect(grid(task('geo-csv', geo))).toBe('lat,lon,city\n51.5,-0.12,London')
  expect(grid(task('csv-stack', 'a\n=SUM(A2)', '', 'a\n-2+4'))).toContain("'-2+4")
  expect(models(task('json-go', '{"id":1,"items":[{"sku":"X"}]}', '', 'Cart'))).toContain(
    'Items []CartItems'
  )
  expect(models(task('json-zod', '{"name":"a"}', '', 'User'))).toContain('"name": z.string()')
  expect(() => models(task('json-go', '{"id":2,"Id":1}', '', 'User'))).toThrow()
  expect(() => models(task('json-go', '{}', '', '1!!'))).toThrow()
})

test('HTTP conversion respects literals and never reads local files or makes requests', () => {
  const curl = "curl 'https://example.org/a?b=1' -H 'X-Sample: word pair' -d 'hello world'"
  const doc = JSON.parse(requests(task('curl-json', curl)))
  expect(doc.method).toBe('POST')
  expect(doc.body).toBe('hello world')
  expect(doc.headers[0]).toEqual(['X-Sample', 'word pair'])
  expect(requests(task('http-curl', requests(task('curl-http', curl)), 'HTTPS'))).toContain(
    "'hello world'"
  )
  expect(() => requests(task('curl-fetch', 'curl https://example.org -d @file'))).toThrow()
  expect(() => requests(task('url-template', 'javascript:{x}', '', '{"x":1}'))).toThrow()
  expect(requests(task('url-sort', 'https://example.org/?b=2&a=3&a=1'))).toEndWith('?a=3&a=1&b=2')
  expect(devops(task('semver-compare', '1.2.0-beta.1', '', '1.2.0'))).toContain(' < ')
  expect(devops(task('env-compare', 'NAME=a', '', 'NAME=b'))).not.toContain('NAME')
  expect(devops(task('glob', 'a/b.ts\na/b/c.ts\na/b.tsx', 'Matches', 'a/**/*.ts'))).toBe(
    'a/b.ts\na/b/c.ts'
  )
})
test('dates, numerical edge cases, address families and test data', async () => {
  expect(planning(task('week-date', '2020-W53-5'))).toBe('2021-01-01')
  expect(() => planning(task('week-date', '2021-W53-1'))).toThrow()
  expect(planning(task('month-shift', '2024-01-31', '', '1'))).toBe('2024-02-29')
  expect(planning(task('epoch-precision', '-1', 'Nanoseconds'))).toContain('-0.000000001')
  expect(metrics(task('correlation', '1 2 3', '', '4 3 2'))).toBe('-1')
  expect(metrics(task('byte-align', '1025 64'))).toContain('1088')
  expect(() => metrics(task('z-scores', '7 7 7'))).toThrow()
  expect(addresses(task('ip-common', '192.0.2.1', '', '192.0.2.31'))).toBe('192.0.2.0/27')
  expect(addresses(task('ipv6-block', '::/0'))).toContain(String(2n ** 128n))
  expect(addresses(task('cidr-contains', '2001:db8::1', '', '2001:db8::/32'))).toBe('Inside')
  expect(() => addresses(task('cidr-split', '::/0', '', '128'))).toThrow()
  expect(await fixtures(task('uuid5', 'www.example.com', 'DNS'))).toBe(
    '2ed6657d-e927-568b-95e1-2665a8aea6a2'
  )
  expect(await fixtures(task('luhn', '7992739871', 'Append digit'))).toBe('79927398713')
  expect(await fixtures(task('gtin', '400638133393'))).toBe('4006381333931')
  expect(editing(task('text-occurrences', 'aaaa', 'Exact', 'aa'))).toBe('3')
  expect(editing(task('text-mirror', '(a👩‍💻)'))).toBe('(👩‍💻a)')
  expect(units(task('throughput', '1', 'req/s'))).toMatch(/req\/day\s+86400/)
})
test('graph schedules and paths distinguish cycles and disconnected nodes', () => {
  const graph = new Map([
    ['A', new Set(['B'])],
    ['B', new Set(['C'])],
    ['C', new Set<string>()],
    ['D', new Set<string>()]
  ])
  expect(analyze(graph, 'graph-path', 'A C', '')).toContain('A → B → C')
  expect(analyze(graph, 'graph-path', 'A D', '')).toContain('No directed path')
  expect(analyze(graph, 'graph-order', '', '')).toContain('A, D')
  graph.get('C')!.add('A')
  expect(analyze(graph, 'graph-order', '', '')).toContain('Cycle')
  expect(analyze(graph, 'graph-bipartite', '', '')).toContain('Conflict')
  expect(analyze(graph, 'graph-scc', '', '')).toBe('A, B, C\nD')
})

test('favicon templates escape text, retain graphemes and distinguish transparent and app icons', () => {
  expect(initials('Ada Lovelace')).toBe('AL')
  expect(initials('🧑‍💻 lab')).toBe('🧑‍💻L')
  const symbol = { ...initial, fill: 'Transparent' as const, text: '<>&' }
  const face = artwork(symbol, 'Test', 'web')
  expect(face).toContain('&lt;&gt;&amp;')
  expect(face).toContain('fill="none"')
  expect(artwork(symbol, 'Test', 'app')).toContain('fill="' + initial.from + '"')
  expect(artwork(symbol, 'Test', 'mask')).not.toContain('fill="none"')
})
test('favicon presets and install snippets link only files in the selected package', () => {
  for (const [p, selected] of Object.entries(presets)) {
    if (p === 'None') continue
    const options = { ...icons, selected, path: '/blog/icons', start: '/blog/' }
    const summary = plan(options, 'Notes & code', '#123456')
    expect(summary.count).toBe(selected.length)
    for (const text of [summary.html, summary.next]) {
      const urls = [...text.matchAll(/"(\/[^"]*)"/g)].map((m) => m[1])
      for (const url of urls) {
        expect(url).toStartWith('/blog/icons/')
        expect(selected).toContain(url.slice('/blog/icons/'.length))
      }
    }
    if (!selected.includes('site.webmanifest')) continue
    const manifest = JSON.parse(summary.installation['site.webmanifest'])
    expect(manifest.name).toBe('Notes & code')
    expect(manifest.start_url).toBe('/blog/')
    for (const icon of manifest.icons) expect(selected).toContain(icon.src)
  }
  const custom = plan(
    {
      ...icons,
      selected: ['favicon.ico', 'maskable-192x192.png', 'site.webmanifest'],
      custom: '73, 144, 73'
    },
    'A',
    '#123456'
  )
  expect(custom.count).toBe(5)
  expect(JSON.parse(custom.installation['site.webmanifest']).icons).toEqual([
    { src: 'maskable-192x192.png', sizes: '192x192', purpose: 'maskable', type: 'image/png' }
  ])
  expect(custom.html).not.toContain('/favicon-16x16.png')
  for (const path of ['//remote.test/', 'wrong', '/<test>/', '/../', '/"x', '/./', '/%2e%2e/']) {
    expect(() => plan({ ...icons, path }, 'Test', '#123456')).toThrow()
    expect(() => plan({ ...icons, start: path }, 'Test', '#123456')).toThrow()
  }
  for (const custom of ['9.1', '7', '1025', '8,9,10,11,12,13,14,15,16', 'foo']) {
    expect(() => plan({ ...icons, custom }, 'Test', '#123456')).toThrow()
  }
  expect(() => plan({ ...icons, selected: [] }, 'Test', '#123456')).toThrow()
})
