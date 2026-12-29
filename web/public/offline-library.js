// Safe to run with an empty or partially damaged store. No remote requests.
const rows = new Map()
const input = document.querySelector('input')
const select = document.querySelector('select')
const more = document.querySelector('button')
const list = document.querySelector('#items')
let limit = 40
let damaged = false

function read(key) {
  try {
    return JSON.parse(localStorage.getItem(key)) ?? {}
  } catch {
    damaged = true
    return {}
  }
}
function array(value) {
  return Array.isArray(value) ? value : []
}
function add(url, group, title, detail, note) {
  if (typeof url !== 'string' || !URL.canParse(url)) return
  const addr = new URL(url)
  if (!['http:', 'https:'].includes(addr.protocol) || addr.username || addr.password) return
  const row = rows.get(url) ?? { url, groups: new Set() }
  if (typeof title === 'string' && title) row.title = title
  if (typeof detail === 'string' && detail) row.detail = detail
  if (typeof note === 'string' && note) row.note = note
  row.groups.add(group)
  rows.set(url, row)
}
function element(parent, tag, text) {
  const item = document.createElement(tag)
  item.textContent = text
  parent.append(item)
  return item
}
const prefs = read('csbuddy-profile-v1')
const resources = read('cs-resources').state ?? {}
for (const item of array(prefs.queue))
  add(item?.publisherUrl ?? item?.url, 'Reading queue', item?.title, item?.publisher)
for (const url of array(resources.saved).reverse()) {
  const row = resources.snapshots?.[url]?.row
  add(url, 'Favorites', row?.name, row?.description)
}
for (const p of array(read('cs-resources-rss').state?.saved))
  add(p?.url, 'Saved posts', p?.title, p?.webOnly ? '' : p?.summary)
for (const link of array(prefs.custom))
  add(link?.url, 'Personal links', link?.name, link?.description)
for (const collection of array(prefs.collections)) {
  if (typeof collection?.name !== 'string') continue
  const group = 'Collection · ' + collection.name
  element(select, 'option', group)
  for (const url of array(collection.urls)) add(url, group, prefs.items?.[url]?.name)
}
for (const [url, n] of Object.entries(prefs.notes ?? {})) add(url, 'Notes', n?.name, '', n?.body)

function show() {
  list.replaceChildren()
  const term = input.value.toLowerCase().trim()
  const matches = [...rows.values()].filter(
    (r) =>
      (!select.value || r.groups.has(select.value)) &&
      [r.title, r.detail, r.url, r.note, ...r.groups].join(' ').toLowerCase().includes(term)
  )
  document.querySelector('#status').textContent =
    matches.length +
    (matches.length === 1 ? ' item' : ' items') +
    (damaged ? ' · Some records are unreadable. Restore a backup when online.' : '')
  for (const r of matches.slice(0, limit)) {
    const card = element(list, 'article', '')
    element(card, 'small', [...r.groups].join(' · '))
    const link = element(element(card, 'h2', ''), 'a', r.title || r.url)
    link.href = r.url
    link.rel = 'noreferrer'
    if (r.title) element(card, 'small', new URL(r.url).hostname)
    if (r.detail) element(card, 'p', r.detail)
    if (r.note) element(card, 'aside', r.note)
  }
  more.hidden = limit >= matches.length
}
input.oninput = select.onchange = () => {
  limit = 40
  show()
}
more.onclick = () => {
  limit += 40
  show()
}
document.querySelector('form').onsubmit = (e) => e.preventDefault()
show()
