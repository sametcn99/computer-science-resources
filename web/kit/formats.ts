import { parseDocument, stringify } from 'yaml'
import { parse as read, stringify as write } from 'smol-toml'
import { parse } from './records'
import { dispatch, requireInput as check } from './operation'
function yaml(text: string) {
  const doc = parseDocument(text, { uniqueKeys: true, stringKeys: true })
  check(!doc.errors.length && !doc.warnings.length, 'Check YAML syntax, keys and tag names.')
  return doc.toJS({ maxAliasCount: 20 })
}
function toml(x: unknown) {
  check(x !== null && typeof x === 'object' && !Array.isArray(x), 'TOML needs a top-level object.')
  return write(x)
}
function json(x: unknown) {
  return JSON.stringify(
    x,
    (_, v) => {
      check(
        typeof v !== 'number' ||
          (Number.isFinite(v) && (!Number.isInteger(v) || Number.isSafeInteger(v))),
        'Use finite numbers within the safe integer range.'
      )
      return v
    },
    2
  )
}
export const run = dispatch({
  yaml: ({ text, mode }) => (mode.startsWith('YAML') ? json(yaml(text)) : stringify(parse(text))),
  toml: ({ text, mode }) => (mode.startsWith('TOML') ? json(read(text)) : toml(parse(text))),
  'yaml-toml': ({ text, mode }) =>
    mode.startsWith('YAML') ? toml(yaml(text)) : stringify(parse(json(read(text)))),
  'yaml-format': ({ text, mode, options }) => {
    const value = yaml(text)
    return mode === 'Validate'
      ? 'Valid YAML'
      : stringify(value, {
          indent: mode === '4 spaces' ? 4 : 2,
          lineWidth:
            options?.lineWidth === 'Unlimited'
              ? 0
              : options?.lineWidth === '100'
                ? 100
                : options?.lineWidth === '120'
                  ? 120
                  : 80
        })
  },
  'toml-format': ({ text, mode }) => {
    const value = read(text)
    return mode === 'Validate' ? 'Valid TOML' : write(value)
  }
})
