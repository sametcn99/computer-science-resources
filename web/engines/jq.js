import { loadJq } from 'jq-wasm'
import { asset, guard } from './helpers'
export async function run({ text, other, mode, base, id }) {
  guard(
    text.trim() && other.length <= 2000,
    'Supply data and limit the filter to 2,000 characters.'
  )
  const jq = await loadJq({ wasmURL: base + 'jq.wasm' })
  let query = other,
    flags =
      mode === 'Slurp' ? ['-s'] : mode === 'Raw strings' ? ['-r'] : mode === 'Compact' ? ['-c'] : []
  if (id === 'ndjson-group') {
    flags = ['-s']
    guard(other, 'Enter a key.')
    const field = '.' + '[' + JSON.stringify(other) + ']'
    query = 'group_by(' + field + ') | map({key: .[0]' + field + ', count:length, rows:.})'
  } else if (id === 'json-walk')
    query = 'walk(if type=="object" or type=="array" then . else (' + other + ') end)'
  else if (id === 'json-leaves') {
    query = 'paths(scalars) as $p | [($p|tojson), (getpath($p)|type), (getpath($p)|tojson)] | @tsv'
    flags = ['-r']
  }
  guard(
    query.trim() && !query.includes('\0') && !text.includes('\0'),
    'Use a filter and valid JSON without NUL bytes.'
  )
  const { stdout, stderr, exitCode } = jq.raw(text, '(' + query + ')', flags)
  guard(exitCode === 0, stderr || 'Check your JSON and jq expression.')
  guard(stdout.length <= 1000000, 'The output is too large.')
  return {
    value: stdout || 'No results.',
    downloads: [asset(id === 'json-leaves' ? 'paths.tsv' : 'result.txt', stdout, 'text/plain')]
  }
}
