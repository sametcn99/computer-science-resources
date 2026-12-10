export function readOptions(valueOptions: string[], booleanOptions: string[] = []) {
  const args = Bun.argv.slice(2)
  const values = new Map<string, string>()
  const flags = new Set<string>()
  const positionals: string[] = []

  for (let index = 0; index < args.length; index++) {
    const arg = args[index]
    if (arg === '--') {
      positionals.push(...args.slice(index + 1))
      break
    }
    if (arg === '-' || !arg.startsWith('-')) {
      positionals.push(arg)
      continue
    }

    const equals = arg.indexOf('=')
    const option = equals < 0 ? arg : arg.slice(0, equals)
    if (equals < 0 && booleanOptions.includes(option)) {
      flags.add(option)
      continue
    }
    if (!valueOptions.includes(option)) throw new Error('Unknown option ' + arg)
    const value = equals < 0 ? args[index + 1] : arg.slice(equals + 1)
    if (value === undefined || (equals < 0 && value !== '-' && value.startsWith('-')))
      throw new Error('Missing value for ' + option)
    if (equals < 0) index++
    values.set(option, value)
  }

  return { values, flags, positionals }
}
