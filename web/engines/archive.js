import { Archive } from 'libarchive.js'
import { zipSync } from 'fflate'
import { bytes, guard, number, asset } from './helpers'
export async function run({ id, text, base, file }) {
  Archive.init({ workerUrl: base + 'worker-bundle.js' })
  const source =
    file ??
    new File(
      [
        zipSync({
          'docs/hello.txt': bytes('Hello from CSBuddy!'),
          'tasks.csv': bytes('title,status\nRead,done')
        })
      ],
      'example.zip'
    )
  const reader = await Archive.open(source)
  try {
    // Inspect the flat listing before constructing any paths or extracting bytes.
    const entries = (await reader.client.listFiles()).filter((f) => f.type === 'FILE')
    guard(entries.length <= 3000, 'Use at most 3,000 entries.')
    let total = 0
    for (const row of entries) {
      guard(
        !/^(?:[\\/]|[a-z]:)|(?:^|[\\/])\.\.(?:[\\/]|$)/i.test(row.path) &&
          Number.isSafeInteger(row.size) &&
          row.size >= 0,
        'Unsupported archive entry.'
      )
      total += row.size
    }
    const summary = entries.length + ' files · ' + total + ' bytes expanded'
    if (id === 'archive-extract') {
      const matches = entries.filter((r) => r.path === text.trim())
      guard(matches.length === 1, 'Choose a single, exact file path from the archive listing.')
      const row = matches[0]
      guard(
        row.size <= 8000000 && total <= 64000000,
        'Choose a file under 8 MB in an archive under 64 MB expanded.'
      )
      const result = await reader.extractSingleFile(row.path)
      guard(result.size === row.size, 'The extracted size does not match the directory.')
      return {
        summary,
        value: row.path + '  ' + row.size + ' bytes',
        downloads: [asset(row.path.split(/[\\/]/).pop(), result)]
      }
    }
    if (id === 'archive-size')
      return {
        summary,
        value:
          entries
            .sort((a, b) => b.size - a.size)
            .slice(0, number(text, 1, 3000))
            .map(
              (e) =>
                e.path +
                '  ' +
                e.size +
                ' bytes  ' +
                ((100 * e.size) / (total || 1)).toFixed(2) +
                '%'
            )
            .join('\n') || 'Empty archive'
      }
    return {
      summary,
      value:
        entries
          .filter((e) => e.path.includes(text.trim()))
          .map((e) => e.path + '  ' + e.size + ' bytes')
          .sort()
          .join('\n') || 'No matching entries.'
    }
  } finally {
    await reader.close()
  }
}
