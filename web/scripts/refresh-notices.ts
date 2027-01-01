// Maintainer command only. Site builds read the committed metadata without network access.
import { platformPackages } from './notice-lock'
const list: Record<string, string> = {}
for (const [spec, integrity] of platformPackages()) {
  const at = spec.lastIndexOf('@')
  const name = spec.slice(0, at),
    version = spec.slice(at + 1)
  const url =
    'https://registry.npmjs.org/' + name.replace('/', '%2f') + '/' + encodeURIComponent(version)
  let ok = false
  for (let i = 0; i < 3 && !ok; i++) {
    try {
      const r = await fetch(url, { signal: AbortSignal.timeout(12000), redirect: 'error' })
      if (!r.ok) throw Error('Registry status ' + r.status)
      const pkg = await r.json()
      if (
        pkg.dist?.integrity !== integrity ||
        pkg.name !== name ||
        pkg.version !== version ||
        typeof pkg.license !== 'string'
      )
        throw Error('Check the package integrity or license field.')
      list[spec] = pkg.license
      ok = true
    } catch (e) {
      if (i === 2) throw Error('Cannot verify ' + spec, { cause: e })
      await Bun.sleep(800)
    }
  }
}
await Bun.write('web/notices/platform.json', JSON.stringify(list, null, 2) + '\n')
console.log(
  'Verified ' +
    Object.keys(list).length +
    ' platform and bundled package versions against bun.lock.'
)
