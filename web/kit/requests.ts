import { escapeText } from 'entities'
import { type Operation, requireInput as check } from './operation'
import { parse } from './records'
const pretty = (v: unknown) => JSON.stringify(v, null, 2)
const quote = (s: string) => "'" + s.replaceAll("'", "'\\''") + "'"
function url(s: string) {
  const u = new URL(s)
  check(
    /^https?:$/.test(u.protocol) && !u.username && !u.password,
    'Use an HTTP(S) address without embedded credentials.'
  )
  return u
}
function tokens(s: string) {
  const list: string[] = []
  let word = '',
    q = '',
    started = false
  for (let i = 0; i < s.length; i++) {
    const c = s[i]
    if (c === '\\' && q !== "'") {
      check(++i < s.length, 'Incomplete escape.')
      if (s[i] !== '\n') {
        word += s[i]
        started = true
      }
    } else if (q) {
      if (c === q) q = ''
      else word += c
    } else if (c === '"' || c === "'") {
      q = c
      started = true
    } else if (/\s/.test(c)) {
      if (started) list.push(word)
      word = ''
      started = false
    } else {
      word += c
      started = true
    }
  }
  check(!q, 'Close quoted strings.')
  if (started) list.push(word)
  return list
}
function header(s: string): [string, string] {
  const i = s.indexOf(':')
  check(
    i > 0 && /^[\w-]+$/.test(s.slice(0, i)) && !/[\r\n]/.test(s),
    'Use a header like Accept: application/json.'
  )
  return [s.slice(0, i), s.slice(i + 1).trim()]
}
type RequestData = { method: string; address: URL; headers: [string, string][]; body?: string }
function fromCurl(s: string): RequestData {
  const t = tokens(s)
  check(t[0] === 'curl', 'Start the command with curl.')
  let method = '',
    address: URL | undefined,
    body: string | undefined
  const headers: [string, string][] = []
  for (let i = 1; i < t.length; i++) {
    const arg = t[i]
    if (/^https?:\/\//i.test(arg) && !address) {
      address = url(arg)
      continue
    }
    const v = t[++i]
    check(v !== undefined, 'Missing argument value.')
    if (arg === '-H' || arg === '--header') headers.push(header(v))
    else if (arg === '-X' || arg === '--request') method = v.toUpperCase()
    else {
      check(
        ['-d', '--data', '--data-raw', '--data-binary'].includes(arg) &&
          body === undefined &&
          !v.startsWith('@'),
        'Use only -X, -H and a single inline -d argument.'
      )
      body = v
    }
  }
  check(address && (!method || /^[A-Z]+$/.test(method)), 'Supply one URL and a valid method.')
  if (body !== undefined && !headers.some(([k]) => k.toLowerCase() === 'content-type'))
    headers.push(['Content-Type', 'application/x-www-form-urlencoded'])
  return { method: method || (body === undefined ? 'GET' : 'POST'), address, body, headers }
}
function message(s: string) {
  const [head, ...parts] = s.replaceAll('\r\n', '\n').split('\n\n')
  const [start, ...rows] = head.split('\n')
  return {
    start,
    body: parts.length ? parts.join('\n\n') : undefined,
    headers: rows.filter(Boolean).map(header)
  }
}
function fromHTTP(s: string, protocol: string) {
  const { start, body, headers } = message(s)
  const m = /^([A-Z]+) (\S+) HTTP\/1\.[01]$/.exec(start)
  const host = headers.find(([k]) => k.toLowerCase() === 'host')?.[1]
  check(
    m && host && m[2].startsWith('/') && !/[/?#@\\\s]/.test(host),
    'Use a request line with an absolute path and a Host header.'
  )
  return {
    address: url(protocol.toLowerCase() + '://' + host + m[2]),
    method: m[1],
    body,
    headers: headers.filter(([k]) => !['host', 'content-length'].includes(k.toLowerCase()))
  }
}
function emit({ address, method, body, headers }: RequestData, kind: string) {
  const target = address.href
  if (kind === 'curl')
    return [
      'curl',
      '-X',
      method,
      quote(target),
      ...headers.map(([k, v]) => '-H ' + quote(k + ': ' + v)),
      ...(body === undefined ? [] : ['--data-raw ' + quote(body)])
    ].join(' ')
  if (kind === 'http')
    return [
      method + ' ' + address.pathname + address.search + ' HTTP/1.1',
      'Host: ' + address.host,
      ...headers.filter(([k]) => k.toLowerCase() !== 'host').map(([k, v]) => k + ': ' + v),
      '',
      body ?? ''
    ].join('\r\n')
  if (kind === 'fetch') {
    check(
      body === undefined || !['GET', 'HEAD'].includes(method),
      'Fetch does not support a body on GET or HEAD.'
    )
    return (
      'const response = await fetch(' +
      JSON.stringify(target) +
      ', ' +
      pretty({ method, headers, body }) +
      ');'
    )
  }
  if (kind === 'python') {
    check(
      new Set(headers.map(([k]) => k.toLowerCase())).size === headers.length,
      'Combine repeated header names first.'
    )
    return (
      'import requests\n\nresponse = requests.request(' +
      JSON.stringify(method) +
      ', ' +
      JSON.stringify(target) +
      ', headers=' +
      pretty(Object.fromEntries(headers)) +
      (body === undefined ? '' : ', data=' + JSON.stringify(body) + '.encode("utf-8")') +
      ')'
    )
  }
  return pretty({ url: target, method, headers, body })
}
function fields(s: string) {
  const v = parse(s)
  check(v && typeof v === 'object' && !Array.isArray(v), 'Use a JSON object.')
  return v
}
const reasons =
  '100 Continue|101 Switching Protocols|103 Early Hints|200 OK|201 Created|202 Accepted|203 Non-Authoritative Information|204 No Content|205 Reset Content|206 Partial Content|207 Multi-Status|208 Already Reported|226 IM Used|300 Multiple Choices|301 Moved Permanently|302 Found|303 See Other|304 Not Modified|307 Temporary Redirect|308 Permanent Redirect|400 Bad Request|401 Unauthorized|402 Payment Required|403 Forbidden|404 Not Found|405 Method Not Allowed|406 Not Acceptable|407 Proxy Authentication Required|408 Request Timeout|409 Conflict|410 Gone|411 Length Required|412 Precondition Failed|413 Content Too Large|414 URI Too Long|415 Unsupported Media Type|416 Range Not Satisfiable|417 Expectation Failed|421 Misdirected Request|422 Unprocessable Content|423 Locked|424 Failed Dependency|425 Too Early|426 Upgrade Required|428 Precondition Required|429 Too Many Requests|431 Request Header Fields Too Large|451 Unavailable For Legal Reasons|500 Internal Server Error|501 Not Implemented|502 Bad Gateway|503 Service Unavailable|504 Gateway Timeout|505 HTTP Version Not Supported|506 Variant Also Negotiates|507 Insufficient Storage|508 Loop Detected|510 Not Extended|511 Network Authentication Required'
export const run: Operation = ({ id = '', text, other, mode }) => {
  check(!text.includes('\0') && !other.includes('\0'), 'Remove NUL characters.')
  if (id.startsWith('curl-')) return emit(fromCurl(text), id.slice(5))
  switch (id) {
    case 'http-curl':
    case 'http-fetch':
      return emit(fromHTTP(text, mode), id.slice(5))
    case 'http-parts':
      return pretty(message(text))
    case 'http-builder': {
      const body = other.trim() ? JSON.stringify(parse(other)) : undefined
      check(mode !== 'GET' || !body, 'Clear the body for GET.')
      return emit(
        {
          method: mode,
          address: url(text),
          headers: body ? [['Content-Type', 'application/json']] : [],
          body
        },
        'http'
      )
    }
    case 'http-status':
      return (
        reasons
          .split('|')
          .filter((s) => s.toLowerCase().includes(text.trim().toLowerCase()))
          .join('\n') || 'No common status found.'
      )
    case 'graphql-request': {
      const [to, ...rest] = other.split(/\r?\n/)
      return emit(
        {
          method: 'POST',
          address: url(to),
          headers: [['Content-Type', 'application/json']],
          body: JSON.stringify({
            query: text,
            variables: rest.length ? fields(rest.join('\n')) : {}
          })
        },
        'curl'
      )
    }
    case 'har-report': {
      const entries = JSON.parse(text)?.log?.entries
      check(Array.isArray(entries), 'Use a HAR containing log.entries.')
      return pretty(
        entries
          .map((r) => {
            const u = url(r.request.url)
            return {
              url: u.origin + u.pathname,
              method: r.request.method,
              status: r.response.status,
              bytes: r.response.bodySize,
              ms: r.time
            }
          })
          .sort((a, b) => b.ms - a.ms)
      )
    }
    case 'accept-language':
      return pretty(
        text
          .split(',')
          .map((s) => {
            const m = /^([\w*-]+)(?:\s*;\s*q=(0(?:\.\d{0,3})?|1(?:\.0{0,3})?))?$/i.exec(s.trim())
            check(m, 'Check the language tags and quality weights.')
            return { tag: m[1], weight: Number(m[2] ?? 1) }
          })
          .sort((a, b) => b.weight - a.weight)
      )
    case 'cache-directives':
      return pretty(
        text.split(',').map((s) => {
          const [k, v] = s.trim().split('='),
            name = k.toLowerCase()
          return v &&
            /^\d+$/.test(v) &&
            /^(s-maxage|max-age|min-fresh|max-stale|stale-while-revalidate|stale-if-error)$/.test(
              name
            )
            ? { name, seconds: Number(v), hours: Number(v) / 3600 }
            : { name, value: v ?? true }
        })
      )
    case 'url-sort': {
      const u = url(text)
      u.searchParams.sort()
      return u.href
    }
    case 'url-diff': {
      const parts = (u: URL) => {
        const query = new Map<string, string[]>()
        for (const [k, v] of u.searchParams) {
          if (!query.has(k)) query.set(k, [])
          query.get(k)!.push(v)
        }
        return Object.entries({
          origin: u.origin,
          path: u.pathname,
          hash: u.hash,
          query: Object.fromEntries([...query].sort(([a], [b]) => a.localeCompare(b)))
        })
      }
      const b = parts(url(other))
      return pretty(
        Object.fromEntries(
          parts(url(text)).flatMap(([k, v], i) =>
            JSON.stringify(v) === JSON.stringify(b[i][1]) ? [] : [[k, [v, b[i][1]]]]
          )
        )
      )
    }
    case 'url-append': {
      const u = url(text)
      for (const [k, v] of Object.entries(fields(other)))
        for (const part of Array.isArray(v) ? v : [v]) {
          check(typeof part !== 'object', 'Use strings, numbers, booleans or lists of them.')
          u.searchParams.append(k, String(part))
        }
      return u.href
    }
    case 'url-template': {
      const values = fields(other)
      let size = text.length
      return url(
        text.replace(/\{([\w.-]+)\}/g, (_, k) => {
          check(
            Object.hasOwn(values, k) && typeof values[k] !== 'object',
            'Include a scalar value for each key.'
          )
          size += String(values[k]).length
          check(size < 200000, 'URL is too long.')
          return encodeURIComponent(String(values[k]))
        })
      ).href
    }
    case 'data-attributes':
      return text
        .trim()
        .split(/\r?\n/)
        .map((s) => {
          if (mode.startsWith('Attribute')) {
            check(/^data-[\w.:-]+$/i.test(s), 'Begin each name with data-.')
            return s
              .toLowerCase()
              .slice(5)
              .replace(/-([a-z])/g, (_, c) => c.toUpperCase())
          }
          check(/^[\w.:-]+$/.test(s) && !/-[a-z]/.test(s), 'Use valid dataset keys.')
          return 'data-' + s.replace(/[A-Z]/g, (c) => '-' + c.toLowerCase())
        })
        .join('\n')
    case 'disposition': {
      check(text.trim() && !/[\\/\p{Cc}]/u.test(text), 'Use a single plain file name.')
      return (
        'Content-Disposition: ' +
        mode.toLowerCase() +
        "; filename*=UTF-8''" +
        encodeURIComponent(text).replace(
          /['()*]/g,
          (c) => '%' + c.charCodeAt(0).toString(16).toUpperCase()
        )
      )
    }
    case 'basic-link':
      return (
        'Link: ' +
        text
          .trim()
          .split(/\r?\n/)
          .map((s) => '<' + url(s).href + '>; rel="' + mode + '"')
          .join(', ')
      )
    default: {
      const esc = (s: string) => escapeText(s).replaceAll('"', '&quot;')
      return [
        '<form action="' + esc(url(other).href) + '" method="' + mode.toLowerCase() + '">',
        ...Object.entries(fields(text)).map(([k, v]) => {
          check(typeof v !== 'object', 'Use flat string, number or boolean fields.')
          return (
            '  <label>' +
            esc(k) +
            ' <input name="' +
            esc(k) +
            '" value="' +
            esc(String(v)) +
            '"></label>'
          )
        }),
        '  <button type="submit">Submit</button>',
        '</form>'
      ].join('\n')
    }
  }
}
