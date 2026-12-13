// Render transparent animation frames at 2x and quantize the complete sequence.
import sharp from 'sharp'
import { mkdirSync } from 'node:fs'
import { icons } from './messages'
const mint = '#91f4d9',
  teal = '#56c8b4',
  violet = '#bba3ff',
  gold = '#ffcd65',
  ink = '#153638'
const books = (await Bun.file('web/public/logo.svg').text()).split('</title>')[1].split('</svg>')[0]
function frame(t: number) {
  const phase = t * 2 * Math.PI
  const wave = (1 - Math.cos(phase)) / 2
  const star = '<path d="M0 -22Q3 -3 19 0Q3 3 0 22Q-3 3 -19 0Q-3 -3 0 -22" fill="' + gold + '"/>'
  return {
    logo: books.replace('id="book-mint"', 'transform="translate(0 ' + -3 * wave + ')"'),
    rss:
      '<circle cx="9" cy="39" r="5" fill="' +
      mint +
      '"/>' +
      [0, 1, 2]
        .map((i) => {
          const v = (t + i) / 3,
            r = 5 + 32 * v
          return (
            '<path d="M8 ' +
            (40 - r) +
            ' A' +
            r +
            ' ' +
            r +
            ' 0 0 1 ' +
            (8 + r) +
            ' 40" fill="none" stroke="' +
            mint +
            '" stroke-width="5" opacity="' +
            Math.sin(Math.PI * v) +
            '"/>'
          )
        })
        .join(''),
    book:
      '<path fill="' +
      teal +
      '" d="M3 9Q14 6 24 13Q34 6 45 9V40Q34 37 24 43Q14 37 3 40Z"/><path fill="' +
      mint +
      '" d="M24 13Q34 6 43 9V36Q34 34 24 40Z"/><path fill="' +
      violet +
      '" d="M24 13L' +
      (42 - 36 * wave) +
      ' 5V33L24 40Z"/>',
    new:
      '<g transform="translate(21 26) rotate(' +
      (wave * 20 - 10) +
      ') scale(' +
      (0.75 + 0.22 * wave) +
      ')">' +
      star +
      '</g><g transform="translate(38 10) scale(' +
      (0.5 - wave * 0.25) +
      ')">' +
      star +
      '</g>',
    chart: [mint, teal, violet]
      .map((color, i) => {
        const h = 13 + i * 8 + 6 * Math.sin(phase - i)
        return (
          '<rect x="' +
          (4 + i * 15) +
          '" y="' +
          (43 - h) +
          '" width="10" height="' +
          h +
          '" rx="3" fill="' +
          color +
          '"/>'
        )
      })
      .join(''),
    trophy:
      '<path d="M14 12H4Q4 26 16 26M34 12H44Q44 26 32 26M24 28V41M15 42H33" stroke="' +
      gold +
      '" stroke-width="4" fill="none"/><path fill="' +
      gold +
      '" d="M10 6H38Q38 31 24 32Q10 31 10 6"/><g transform="translate(' +
      (15 + wave * 17) +
      ' 13) scale(.36)">' +
      star.replace(gold, 'white') +
      '</g>',
    rocket:
      '<g transform="translate(24 24) rotate(40) translate(0 ' +
      -2 * wave +
      ')"><path d="M-5 10L0 ' +
      (17 + 6 * wave) +
      'L5 10" fill="' +
      gold +
      '"/><path fill="' +
      violet +
      '" d="M-7 -2L-15 13H15L7 -2"/><path fill="' +
      mint +
      '" d="M0 -22Q12 -12 7 10H-7Q-12 -12 0 -22"/><circle cy="-6" r="4" fill="' +
      ink +
      '"/></g>',
    settings:
      '<g transform="rotate(' +
      45 * t +
      ' 24 24)" fill="' +
      violet +
      '">' +
      Array.from(
        { length: 4 },
        (_, i) =>
          '<rect x="20" y="2" width="8" height="44" rx="2" transform="rotate(' +
          45 * i +
          ' 24 24)"/>'
      ).join('') +
      '<circle cx="24" cy="24" r="17"/><circle cx="24" cy="24" r="8" fill="' +
      ink +
      '"/></g>',
    success:
      '<circle cx="24" cy="24" r="21" fill="' +
      mint +
      '"/><path d="M12 24L20 32L36 15" fill="none" stroke="' +
      ink +
      '" stroke-width="5" stroke-dasharray="38" stroke-dashoffset="' +
      Math.max(0, 38 * (1 - 2 * wave)) +
      '"/>',
    search:
      '<g transform="translate(' +
      3 * Math.cos(phase) +
      ' ' +
      3 * Math.sin(phase) +
      ')" fill="none" stroke="' +
      mint +
      '" stroke-width="5"><circle cx="19" cy="19" r="12"/><path d="M28 28L41 41"/></g>'
  }
}
mkdirSync('discord/emojis', { recursive: true })
for (const name of Object.keys(icons) as (keyof typeof icons)[]) {
  const frames = []
  for (let i = 0; i < 20; i++) {
    const svg =
      '<svg xmlns="http://www.w3.org/2000/svg" width="256" height="256" viewBox="0 0 48 48" stroke-linecap="round">' +
      frame(i / 20)[name] +
      '</svg>'
    frames.push(await sharp(Buffer.from(svg)).resize(128).ensureAlpha().raw().toBuffer())
  }
  const output = await sharp(Buffer.concat(frames), {
    raw: { width: 128, height: 128 * frames.length, pageHeight: 128, channels: 4 }
  })
    .gif({ delay: 70, loop: 0, colours: 64 })
    .toFile('discord/emojis/' + name + '.gif')
  if (name === 'logo')
    await sharp('discord/emojis/logo.gif', { animated: true })
      .resize(48)
      .gif({ loop: 2, delay: 70 })
      .toFile('web/public/discord-books.gif')
  if (output.size > 256 * 1024) throw Error('Emoji too large')
}
