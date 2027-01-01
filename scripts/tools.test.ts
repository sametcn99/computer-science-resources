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
