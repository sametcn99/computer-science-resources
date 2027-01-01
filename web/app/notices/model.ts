export const groups = [
  'Project',
  'Fonts and artwork',
  'Tool engines',
  'Dependencies',
  'Development',
  'Indirect',
  'Platform',
  'Bundled'
] as const
export type Group = (typeof groups)[number]
export type Notice = {
  id: string
  name: string
  version: string
  group: Group
  license: string
  note?: string
  url: string
  files: number
}
export type License = { id: string; name: string; text: string }
export type Catalog = { rows: Notice[]; licenses: License[]; locked: number; installed: number }
export type Document = { name: string; text: string }
export function identifiers(expression: string) {
  return expression
    .replace(/[()]/g, '')
    .split(/\s+(?:OR|AND)\s+/)
    .filter(Boolean)
}

export function licensePath(id: string) {
  return '/notices/license-' + id.replaceAll(' ', '-').toLowerCase()
}
