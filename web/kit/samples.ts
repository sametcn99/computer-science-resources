import { requireInput as check, type Operation } from './operation'
function count(s: string, max = 1000) {
  const n = Number(s)
  check(Number.isInteger(n) && n > 0 && n <= max, 'Use a whole number between 1 and ' + max + '.')
  return n
}
const random = (n: number) => Math.floor(Math.random() * n)
const email = (i: number) => 'reader' + (i + 1) + '@example.test'
const hex = (n: number) => n.toString(16).padStart(2, '0')
function uuid() {
  const t = Date.now().toString(16).padStart(12, '0')
  return t.slice(0, 8) + '-' + t.slice(8) + '-7' + crypto.randomUUID().slice(15)
}
export const run: Operation = ({ id, text, mode, other }) => {
  const s = text.trim(),
    rows = s
      .split(/\r?\n/)
      .map((x) => x.trim())
      .filter(Boolean)
  check(s, 'Enter a value.')
  switch (id) {
    case 'dice': {
      const match = /^(\d+)d(\d+)$/i.exec(s)
      check(match, 'Use a count and side number such as 2d6.')
      const n = count(match[1]),
        sides = count(match[2], 1000000)
      const values = Array.from({ length: n }, () => random(sides) + 1)
      return values.join(' + ') + ' = ' + values.reduce((a, b) => a + b, 0)
    }
    case 'teams':
    case 'random-pick': {
      const n = count(other, Math.min(rows.length, 1000))
      for (let i = rows.length - 1; i > 0; i--) {
        const j = random(i + 1)
        ;[rows[i], rows[j]] = [rows[j], rows[i]]
      }
      if (id === 'random-pick') return rows.slice(0, n).join('\n')
      const groups = Array.from({ length: n }, () => [] as string[])
      rows.forEach((v, i) => {
        groups[i % n].push(v)
      })
      return groups.map((v, i) => 'Group ' + (i + 1) + '\n' + v.join('\n')).join('\n\n')
    }
    case 'git-branch': {
      const slug = s
        .normalize('NFKD')
        .replace(/\p{M}/gu, '')
        .toLowerCase()
        .replace(/[^\p{L}\p{N}]+/gu, '-')
        .replace(/^-|-$/g, '')
      check(slug, 'Include letters or digits.')
      return mode + '/' + slug
    }
    case 'git-commit':
      check(
        !other || /^[\w./-]+$/.test(other),
        'Use letters, digits and simple separators in the scope.'
      )
      return mode + (other ? '(' + other + ')' : '') + ': ' + s.replace(/\s+/g, ' ')
    case 'changelog': {
      const groups = new Map<string, string[]>()
      for (const v of rows) {
        const parts = /^(\w+)(\([^)]+\))?(!)?:\s+(.+)$/.exec(v),
          type = parts?.[3] ? 'Breaking' : (parts?.[1] ?? 'Other')
        const items = groups.get(type) ?? []
        items.push('- ' + (parts ? (parts[2] ? parts[2] + ' ' : '') + parts[4] : v))
        groups.set(type, items)
      }
      return Array.from(groups, ([k, v]) => '## ' + k + '\n\n' + v.join('\n')).join('\n\n')
    }
  }
  const n = count(s, id === 'sample-ip' ? 762 : 1000)
  const values = Array.from({ length: n }, (_, i) => {
    switch (id) {
      case 'uuid7':
        return uuid()
      case 'mac-address': {
        const a = crypto.getRandomValues(new Uint8Array(6))
        a[0] = (a[0] & 252) | 2
        return Array.from(a, hex).join(mode === 'Colon' ? ':' : '-')
      }
      case 'sample-emails':
        return email(i)
      case 'sample-ip':
        return (
          ['192.0.2.', '198.51.100.', '203.0.113.'][Math.floor(i / 254)] + String((i % 254) + 1)
        )
      case 'sample-csv':
        return [i + 1, email(i), i % 3 !== 0].join(',')
      case 'sample-ndjson':
        return JSON.stringify({
          seq: i + 1,
          event: i % 2 ? 'closed' : 'opened',
          ticket: Math.floor(i / 2) + 1
        })
      default:
        throw Error()
    }
  })
  if (id === 'sample-csv') values.unshift('id,email,active')
  return values.join('\n')
}
