import type { Tool } from './registry'
type Config = {
  label: string
  example: string
  button: string
  modes?: string[]
  other?: string
  second?: string
  note?: string
}
export const config: Record<Tool, Config> = {
  json: {
    label: 'JSON document',
    button: 'Run',
    example: '{"language":"Go","topics":["channels","scheduling"]}',
    modes: ['2 spaces', '4 spaces', 'Minify', 'Validate']
  },
  timestamp: {
    label: 'Time value',
    button: 'Convert',
    example: '1704067200',
    modes: ['Seconds', 'Milliseconds', 'ISO date'],
    note: 'For dates use YYYY-MM-DD or an ISO timestamp with Z or an explicit offset.'
  },
  uuid: {
    label: 'How many identifiers?',
    button: 'Generate',
    example: '3',
    note: 'Generate 1–100 random UUIDs using this browser.'
  },
  base64: {
    label: 'Text or Base64',
    button: 'Convert',
    example: 'Hello, İstanbul 👋',
    modes: ['Encode', 'Decode'],
    note: 'UTF-8 text only. Base64 does not protect a secret.'
  },
  url: {
    label: 'One URL component',
    button: 'Convert',
    example: 'data & systems/例',
    modes: ['Encode', 'Decode']
  },
  jwt: {
    label: 'JWT',
    button: 'Decode',
    example: 'eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiJleGFtcGxlIn0.ZXhhbXBsZQ',
    note: 'Signature unverified. This viewer only decodes the header and payload. Use a sample token.'
  },
  diff: {
    label: 'Original text',
    button: 'Compare',
    example: 'apples\npears\nmangoes',
    other: 'Changed text',
    second: 'apples\ncherries\nmangoes',
    modes: ['Exact', 'Ignore outer spaces'],
    note: 'Lines marked − were removed. Lines marked + were added.'
  },
  base: {
    label: 'Integer without a prefix',
    button: 'Convert',
    example: '9007199254740993',
    modes: [
      '10',
      '2',
      '8',
      '16',
      ...Array.from({ length: 35 }, (_, i) => String(i + 2)).filter(
        (n) => !['10', '2', '8', '16'].includes(n)
      )
    ],
    note: 'Choose the input base. Supports signed integers with up to 4,096 digits.'
  },
  cron: {
    label: 'Cron expression',
    button: 'Preview',
    example: '15 9 * * MON-FRI',
    modes: ['Local', 'UTC'],
    note: 'Minute, hour, day, month, weekday. Restricted day and weekday fields use OR. Repeated local times run twice and skipped times do not run. Up to five runs in eight years.'
  },
  color: {
    label: 'CSS color',
    button: 'Convert',
    example: '#64e0b966',
    note: 'Enter a HEX, RGB or HSL value. Output uses 8-bit sRGB.'
  },
  regex: {
    label: 'JavaScript pattern without delimiters',
    button: 'Test pattern',
    example: '[A-Z]+[0-9]+',
    other: 'Sample text',
    second: 'A32, B19 and ZX400',
    note: 'The first value on each line is the full match, followed by capture groups. Results use UTF-16 indexes.'
  }
}
