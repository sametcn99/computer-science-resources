import { parse, hex, light } from './design'
import { type Operation, requireInput as check } from './operation'
function num(s: string, min = 0, max = 10000) {
  const x = Number(s)
  check(
    s?.trim() && Number.isFinite(x) && x >= min && x <= max,
    'Use a number from ' + min + ' to ' + max + '.'
  )
  return x
}
function count(s: string, min = 1, max = 10000) {
  const x = num(s, min, max)
  check(Number.isInteger(x), 'Use an integer.')
  return x
}
function fields(s: string, n: number) {
  const a = s.trim().split(/[\s,]+/)
  check(a.length === n, 'Enter ' + n + ' values separated by spaces.')
  return a
}
const f = (x: number) => Number(x.toFixed(5))
const pair = (s: string) => fields(s, 2).map(parse)
function readable(s: string) {
  const l = light(s) + 0.05
  return l / 0.05 >= 1.05 / l ? '#000000' : '#ffffff'
}
export const run: Operation = ({ id, text, mode, other }) => {
  switch (id) {
    case 'hsv':
    case 'cmyk': {
      if (mode.startsWith('HEX')) {
        const [r, g, b] = parse(text).map((v) => v / 255),
          v = Math.max(r, g, b),
          d = v - Math.min(r, g, b)
        if (id === 'cmyk')
          return [r, g, b]
            .map((x) => (v ? f((1 - x / v) * 100) : 0))
            .concat(f((1 - v) * 100))
            .join(' ')
        const h =
          d === 0
            ? 0
            : ((v === r ? (g - b) / d : v === g ? 2 + (b - r) / d : 4 + (r - g) / d) + 6) % 6
        return [f(h * 60), v ? f((d / v) * 100) : 0, f(v * 100)].join(' ')
      }
      if (id === 'cmyk') {
        const [c, m, y, k] = fields(text, 4).map((s) => num(s, 0, 100) / 100)
        return hex([c, m, y].map((x) => 255 * (1 - x) * (1 - k)))
      }
      const [a, b, c] = fields(text, 3),
        h = num(a, 0, 360) / 60,
        s = num(b, 0, 100) / 100,
        v = num(c, 0, 100) / 100
      return hex(
        [5, 3, 1].map((n) => {
          const k = (n + h) % 6
          return 255 * v * (1 - s * Math.max(0, Math.min(1, k, 4 - k)))
        })
      )
    }
    case 'color-invert':
      return hex(parse(text).map((v) => 255 - v))
    case 'color-gray': {
      const v = light(text)
      return hex(Array(3).fill(255 * (v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055)))
    }
    case 'color-opacity':
      return Array.from(
        { length: 11 },
        (_, i) =>
          hex(parse(text)) +
          Math.round(i * 25.5)
            .toString(16)
            .padStart(2, '0')
      ).join('\n')
    case 'composite':
    case 'color-ramp': {
      const [a, b] = pair(text),
        mix = (t: number) => hex(a.map((x, i) => x * t + b[i] * (1 - t)))
      if (id === 'composite') return mix(num(other, 0, 100) / 100)
      const n = count(other, 2, 64)
      return Array.from({ length: n }, (_, i) => mix(1 - i / (n - 1))).join('\n')
    }
    case 'color-extract': {
      const values = [...text.matchAll(/#(?:[a-f\d]{8}|[a-f\d]{6}|[a-f\d]{4}|[a-f\d]{3})\b/gi)].map(
        ([s]) =>
          s.length <= 5
            ? '#' +
              [...s.slice(1)]
                .map((c) => c + c)
                .join('')
                .toLowerCase()
            : s.toLowerCase()
      )
      return [...new Set(values)].join('\n')
    }
    case 'color-random':
      return Array.from({ length: count(text, 1, 64) }, () =>
        hex([...crypto.getRandomValues(new Uint8Array(3))])
      ).join('\n')
    case 'readable':
      return text
        .trim()
        .split(/\s+/)
        .map((s) => hex(parse(s)) + ' → ' + readable(s))
        .join('\n')
    case 'luminance':
      return String(f(light(text)))
    case 'fluid-type': {
      const [a, b] = fields(text, 2).map((s) => num(s)),
        [x, y] = fields(other, 2).map((s) => num(s))
      check(a < b && x < y, 'Enter increasing sizes and widths.')
      const m = (b - a) / (y - x)
      return (
        'font-size: clamp(' + a + 'px, ' + f(a - x * m) + 'px + ' + f(m * 100) + 'vw, ' + b + 'px);'
      )
    }
    case 'type-scale': {
      const x = num(text, 1, 256),
        r = num(other, 1.01, 3)
      return (
        ':root {\n' +
        ['xs', 'sm', 'base', 'lg', 'xl', '2xl', '3xl', '4xl']
          .map((s, i) => '  --size-' + s + ': ' + f(x * r ** (i - 2)) + 'px;')
          .join('\n') +
        '\n}'
      )
    }
    case 'css-grid':
      return (
        'display: grid;\ngrid-template-columns: repeat(auto-fit, minmax(min(100%, ' +
        num(text, 1) +
        'px), 1fr));\ngap: ' +
        num(other) +
        'px;'
      )
    case 'css-flex':
      return (
        'display: flex;\nflex-flow: ' +
        (mode === 'Column' ? 'column' : 'row') +
        ' wrap;\ngap: ' +
        num(text) +
        'px;\nalign-items: center;\njustify-content: ' +
        (mode === 'Space between' ? 'space-between' : mode === 'Center' ? 'center' : 'flex-start') +
        ';'
      )
    case 'css-columns':
      return (
        'column-count: ' +
        count(text, 1, 30) +
        ';\ncolumn-gap: ' +
        num(other) +
        'px;\ncolumn-rule: 1px solid currentColor;'
      )
    case 'css-bezier':
      return (
        'cubic-bezier(' +
        fields(text, 4)
          .map((s, i) => (i % 2 ? num(s, -100, 100) : num(s, 0, 1)))
          .join(', ') +
        ')'
      )
    case 'css-triangle': {
      const n = num(text, 1),
        sides = ['bottom', 'left', 'top', 'right']
      return (
        'width: 0;\nheight: 0;\nborder: ' +
        n +
        'px solid transparent;\nborder-' +
        sides[['Up', 'Right', 'Down', 'Left'].indexOf(mode)] +
        '-color: ' +
        hex(parse(other)) +
        ';'
      )
    }
    case 'css-polygon': {
      const n = count(text, 3, 100)
      return (
        'clip-path: polygon(' +
        Array.from({ length: n }, (_, i) => {
          const t = (i * 2 * Math.PI) / n
          return f(50 + 50 * Math.sin(t)) + '% ' + f(50 - 50 * Math.cos(t)) + '%'
        }).join(', ') +
        ');'
      )
    }
    case 'css-stripes': {
      const [a, b] = pair(text).map(hex),
        n = num(other, 1)
      return (
        'repeating-linear-gradient(' +
        (mode === 'Horizontal' ? 0 : mode === 'Vertical' ? 90 : 45) +
        'deg, ' +
        a +
        ' 0 ' +
        n +
        'px, ' +
        b +
        ' ' +
        n +
        'px ' +
        2 * n +
        'px)'
      )
    }
    case 'css-text-shadow':
      return (
        'text-shadow: ' +
        (mode === 'Hard' ? '2px 2px 0 ' : mode === 'Glow' ? '0 0 12px ' : '0 2px 5px ') +
        hex(parse(text)) +
        ';'
      )
    case 'css-focus':
      return (
        ':focus-visible {\n  outline: ' +
        num(other, 1, 20) +
        'px solid ' +
        hex(parse(text)) +
        ';\n  outline-offset: 3px;\n}'
      )
    case 'css-button':
      return (
        '.button {\n  background: ' +
        hex(parse(text)) +
        ';\n  color: ' +
        readable(text) +
        ';\n  padding: .65rem 1rem;\n  border: 0;\n  border-radius: ' +
        num(other) +
        'px;\n}\n.button:hover { filter: brightness(1.1); }'
      )
    case 'css-spinner':
      return (
        '.spinner {\n  width: ' +
        num(other, 1) +
        'px;\n  aspect-ratio: 1;\n  border-radius: 50%;\n  border: 4px solid ' +
        hex(parse(text)) +
        ';\n  border-top-color: transparent;\n}\n@media (prefers-reduced-motion: no-preference) {\n  .spinner { animation: spin 1s linear infinite; }\n}\n@keyframes spin { to { transform: rotate(1turn); } }'
      )
    case 'css-sprite': {
      const [w, h] = fields(text, 2).map((s) => count(s)),
        [a, b] = fields(other, 2),
        n = count(a),
        i = count(b, 0, 100000)
      return (
        'width: ' +
        w +
        'px;\nheight: ' +
        h +
        'px;\nbackground-position: ' +
        -w * (i % n) +
        'px ' +
        -h * Math.floor(i / n) +
        'px;'
      )
    }
    case 'css-media':
      return text
        .trim()
        .split(/\s+/)
        .map((s) => count(s))
        .sort((a, b) => (mode === 'Minimum' ? a - b : b - a))
        .map(
          (x) =>
            '@media (' +
            (mode === 'Minimum' ? 'min' : 'max') +
            '-width: ' +
            x +
            'px) {\n  /* Styles */\n}'
        )
        .join('\n')
    case 'svg-placeholder': {
      const [w, h] = fields(text, 2).map((s) => count(s))
      return (
        '<svg xmlns="http://www.w3.org/2000/svg" width="' +
        w +
        '" height="' +
        h +
        '"><rect width="100%" height="100%" fill="' +
        hex(parse(other)) +
        '"/><text x="50%" y="50%" text-anchor="middle" dominant-baseline="middle" fill="' +
        readable(other) +
        '">' +
        w +
        ' × ' +
        h +
        '</text></svg>'
      )
    }
    default:
      throw Error()
  }
}
