import {
  Code2,
  CaseSensitive,
  Database,
  Globe,
  Palette,
  Clock,
  Sigma,
  Dices,
  Ruler,
  Binary,
  Braces,
  SquareTerminal,
  QrCode,
  Hash,
  FileDiff,
  Regex,
  Timer,
  Fingerprint,
  CalendarClock,
  Link2,
  KeyRound,
  Table2,
  FileCode,
  FileJson,
  ClipboardList,
  Contrast,
  Pipette,
  LetterText,
  FileText,
  Network,
  type LucideIcon
} from 'lucide-react'
import type { Category, Tool } from './registry'

export const groups: Record<Category, { icon: LucideIcon; color: string }> = {
  Data: { icon: Database, color: '#80ecd1' },
  Text: { icon: CaseSensitive, color: '#8fbeff' },
  Encoding: { icon: Binary, color: '#c5a3ff' },
  Web: { icon: Globe, color: '#77dcf1' },
  Code: { icon: Code2, color: '#ffa695' },
  Design: { icon: Palette, color: '#f5a9d1' },
  Create: { icon: Dices, color: '#e6b0ff' },
  Time: { icon: Clock, color: '#ffc785' },
  Numbers: { icon: Sigma, color: '#acd898' },
  Units: { icon: Ruler, color: '#94cadf' }
}
const icons: Partial<Record<Tool, LucideIcon>> = {
  json: Braces,
  timestamp: Timer,
  uuid: Fingerprint,
  base64: Binary,
  url: Link2,
  jwt: KeyRound,
  diff: FileDiff,
  base: Hash,
  cron: CalendarClock,
  regex: Regex,
  qr: QrCode,
  sql: SquareTerminal,
  markdown: FileText,
  digest: Hash,
  count: LetterText,
  contrast: Contrast,
  mix: Pipette,
  'json-types': FileCode,
  env: FileCode,
  'json-summary': ClipboardList,
  cidr: Network,
  ipv4: Network
}
export function ToolIcon({
  id,
  category,
  large = false
}: {
  id: Tool
  category: Category
  large?: boolean
}) {
  const Icon =
    icons[id] ??
    (id.startsWith('csv') || id === 'tsv'
      ? Table2
      : id.startsWith('json')
        ? FileJson
        : groups[category].icon)
  const color = groups[category].color
  return (
    <span
      className={
        'flex items-center justify-center rounded-xl shrink-0 border border-solid ' +
        (large ? 'size-14 max-480:size-11' : 'size-10')
      }
      style={{ color, backgroundColor: color + '13', borderColor: color + '30' }}
    >
      <Icon aria-hidden="true" className={large ? 'size-7!' : 'size-5!'} />
    </span>
  )
}
