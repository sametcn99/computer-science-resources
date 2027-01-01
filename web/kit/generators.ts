import { dispatch, requireInput as check } from './operation'
function count(s: string, max: number) {
  const n = Number(s)
  check(Number.isInteger(n) && n > 0 && n <= max, 'Choose a count from 1 to ' + max + '.')
  return n
}
const alphabet = '0123456789ABCDEFGHJKMNPQRSTVWXYZ'
function pick(size: number, chars: string) {
  const limit = 256 - (256 % chars.length)
  let s = ''
  while (s.length < size) {
    for (const v of crypto.getRandomValues(new Uint8Array(size - s.length)))
      if (v < limit) s += chars[v % chars.length]
  }
  return s
}
const stacks: Record<string, string[]> = {
  node: ['node_modules/', 'dist/', 'coverage/', '.next/'],
  python: ['__pycache__/', '*.py[cod]', '.venv/', '.pytest_cache/'],
  rust: ['target/'],
  go: ['*.test', '*.out', 'bin/'],
  java: ['*.class', 'target/', 'build/', '.gradle/'],
  dotnet: ['bin/', 'obj/', '.vs/', '*.user'],
  macos: ['.DS_Store', '._*'],
  windows: ['Thumbs.db', 'Desktop.ini'],
  vscode: ['.vscode/'],
  idea: ['.idea/', '*.iml']
}
export const run = dispatch({
  lorem: ({ text, mode }) => {
    const pool =
      mode === 'English'
        ? [
            'At dawn the observatory opens its shutters.',
            'Above the pines, the first satellite crosses the sky.',
            'A quiet signal travels from the lake to the nearest station.',
            'The team checks the maps and updates the display.',
            'An amber line marks the next orbit on the horizon.'
          ]
        : [
            'Lorem ipsum dolor sit amet, consectetur adipiscing elit.',
            'Donec at metus quis quam accumsan elementum.',
            'Nunc congue eros nec massa posuere, nec posuere lorem aliquet.',
            'Ut blandit purus non turpis efficitur aliquet.',
            'Integer vitae augue a augue placerat mattis.'
          ]
    return Array.from({ length: count(text, 100) }, (_, i) =>
      [0, 1, 2, 3].map((k) => pool[(i + k) % pool.length]).join(' ')
    ).join('\n\n')
  },
  ulid: ({ text, options }) => {
    let time = Date.now(),
      head = ''
    for (let i = 0; i < 10; i++) {
      head = alphabet[time % 32] + head
      time = Math.floor(time / 32)
    }
    const ids = Array.from({ length: count(text, 100) }, () => head + pick(16, alphabet))
    return (options?.sort === 'Ascending' ? ids.sort() : ids).join('\n')
  },
  ids: ({ text, other, mode }) => {
    const chars =
      mode === 'Hex'
        ? '0123456789abcdef'
        : mode === 'Digits'
          ? '0123456789'
          : 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_'
    return Array.from({ length: count(other, 100) }, () => pick(count(text, 256), chars)).join('\n')
  },
  'uuid-info': ({ text }) => {
    const s = text.trim().toLowerCase()
    check(
      /^[a-f\d]{8}-[a-f\d]{4}-[a-f\d]{4}-[a-f\d]{4}-[a-f\d]{12}$/.test(s),
      'Use a canonical UUID with hyphens.'
    )
    const variant = parseInt(s[19], 16)
    return [
      'Version field   ' + parseInt(s[14], 16),
      'Variant   ' +
        (variant < 8 ? 'NCS' : variant < 12 ? 'RFC 9562' : variant < 14 ? 'Microsoft' : 'Reserved'),
      s.replaceAll('-', '')
    ].join('\n')
  },
  mock: ({ text, mode }) =>
    JSON.stringify(
      Array.from({ length: count(text, 1000) }, (_, i) => {
        const id = i + 1
        if (mode === 'Users')
          return {
            id,
            name: 'User ' + id,
            email: 'user' + id + '@example.org',
            active: i % 3 !== 1
          }
        if (mode === 'Events')
          return {
            id,
            type: ['open', 'click', 'save'][i % 3],
            at: new Date(Date.UTC(2026, 0, 1, 0, i)).toISOString()
          }
        return { id, title: 'Product ' + id, price: 10 + 2 * i, quantity: i % 9 }
      }),
      null,
      2
    ),
  gitignore: ({ text }) => {
    const keys = new Set(
      text
        .toLowerCase()
        .trim()
        .split(/[,\s]+/)
    )
    check(
      [...keys].every((k) => Object.hasOwn(stacks, k)),
      'Choose the stack names listed in the hint.'
    )
    return [
      '.env',
      '.env.*',
      '!.env.example',
      '*.log',
      ...[...keys].map((k) => '\n# ' + k + '\n' + stacks[k].join('\n'))
    ].join('\n')
  },
  readme: ({ text, other }) =>
    '# ' +
    text.trim() +
    '\n\n' +
    other.trim() +
    '\n\n## Getting started\n\n1. Install the prerequisites.\n2. Configure the project.\n3. Run the application.\n\n## Usage\n\nAdd a minimal example here.\n\n## Tests\n\nDocument how to run the test suite.\n\n## License\n\nSpecify your license.\n'
})
