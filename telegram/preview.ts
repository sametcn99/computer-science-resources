import { inventory } from './inventory'
import { directory, type Sources } from './directory'
import { webOrigin } from '../shared/rss/links'
import { officialChannel } from '../shared/telegram-channel'

// Public data only. Do not import the sender or open its state database.
const response = await fetch(webOrigin + '/rss/search.json?mode=facets', {
  signal: AbortSignal.timeout(15000)
})
if (!response.ok) throw Error('Unable to read public RSS facets')
const { sources }: { sources: Sources } = await response.json()
const entry = directory(inventory, sources)
if (!entry) throw Error('No active publishers')
const template = await Bun.file(import.meta.dir + '/preview.html').text()
const file = process.argv[2] ?? '.storage/telegram-catalog.html'
const logo = await Bun.file('web/public/logo.svg').text()
const buttons = entry.keyboard.inline_keyboard[0]
  .map(
    (button) =>
      '<a target="_blank" rel="noopener noreferrer" href="' +
      Bun.escapeHTML(button.url) +
      '">' +
      button.text +
      ' <span>↗</span></a>'
  )
  .join('')
const html = template
  .replace('{{logo}}', () => logo)
  .replace('{{channel}}', () => Bun.escapeHTML(process.env.TELEGRAM_CHANNEL || officialChannel))
  .replace('{{buttons}}', () => buttons)
  .replace('{{message}}', () => entry.html)
await Bun.write(file, html)
console.log(file, entry.publishers, 'publishers', entry.length, 'characters including spacing')
