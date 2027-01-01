import { query } from 'jsonpath-rfc9535'
import { Validator } from '@cfworker/json-schema'
import jmespath from 'jmespath'
import * as msgpack from '@msgpack/msgpack'
import * as cbor from 'cborg'
import { guard, asset, json } from './helpers'
import { parse } from '../kit/records'
export async function run({ text, other, mode, id }) {
  guard(text.length <= 150000 && other.length <= 60000, 'Use a smaller sample or expression.')
  if (id === 'msgpack' || id === 'cbor') {
    const codec = id === 'msgpack' ? msgpack : cbor
    if (mode === 'Encode') {
      const data = codec.encode(parse(text))
      return {
        value: Array.from(data, (b) => b.toString(16).padStart(2, '0')).join(' '),
        downloads: [asset('value.' + id, data)]
      }
    }
    const hex = text.replace(/\s/g, '')
    guard(/^(?:[\da-f]{2})+$/i.test(hex), 'Use an even number of hexadecimal digits.')
    const data = codec.decode(Uint8Array.from(hex.match(/../g), (s) => parseInt(s, 16)))
    return {
      value: JSON.stringify(
        data,
        (_, v) => {
          guard(
            !(
              v instanceof Uint8Array ||
              v instanceof Map ||
              v instanceof Date ||
              typeof v === 'bigint' ||
              (typeof v === 'number' &&
                (!Number.isFinite(v) || (Number.isInteger(v) && !Number.isSafeInteger(v))))
            ),
            'Use JSON-compatible values with safe numeric precision.'
          )
          return v
        },
        2
      )
    }
  }
  const source = parse(text)
  guard(other.trim(), 'Supply an expression or schema.')
  if (id === 'json-validate') {
    const schema = parse(other)
    guard(
      typeof schema === 'boolean' ||
        (schema && typeof schema === 'object' && !Array.isArray(schema)),
      'Use a JSON Schema object or boolean.'
    )
    const result = new Validator(schema, mode, false).validate(source)
    return {
      value: result.valid
        ? 'Valid against schema'
        : result.errors.map((e) => e.instanceLocation + '  ' + e.error).join('\n')
    }
  }
  const value = json(id === 'json-path' ? query(source, other) : jmespath.search(source, other))
  return {
    value: value ?? 'No results.',
    downloads: [asset('result.json', value ?? 'null', 'application/json')]
  }
}
