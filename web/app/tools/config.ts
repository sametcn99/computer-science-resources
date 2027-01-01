import type { Tool } from './registry'
import { extraConfig } from './extra-config'
export type Config = {
  multiple?: boolean
  engine?: string
  file?: string
  label: string
  example: string
  button: string
  modes?: string[]
  other?: string
  second?: string
  note?: string
}
export const config: Record<Tool, Config> = {
  ...extraConfig,
  mermaid: {
    engine: 'mermaid',
    label: 'Mermaid source',
    button: 'Render diagram',
    example:
      'flowchart LR\n  A[Request] --> B{Cached?}\n  B -->|Yes| C[Response]\n  B -->|No| D[Database]\n  D --> C'
  },
  'mermaid-presentation': {
    engine: 'mermaid',
    label: 'Mermaid source',
    button: 'Preview diagram',
    example:
      'flowchart LR\n  A[Commit] --> B[Build]\n  B --> C{Tests pass?}\n  C -->|Yes| D[Deploy]\n  C -->|No| E[Fix]\n  E --> A\n  style D fill:#174a40,stroke:#86e6d2,color:#b8ffeb'
  },
  'mermaid-iframe': {
    engine: 'mermaid',
    label: 'Mermaid source',
    button: 'Build iframe',
    example:
      'sequenceDiagram\n  participant Client\n  participant API\n  Client->>API: GET /tools\n  API-->>Client: 200 OK'
  },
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
    modes: [
      'Local',
      'UTC',
      'Europe/Istanbul',
      'Europe/London',
      'Europe/Berlin',
      'America/New_York',
      'America/Los_Angeles',
      'Asia/Kolkata',
      'Asia/Tokyo',
      'Australia/Sydney'
    ],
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
  },
  'json-sort': {
    label: 'JSON',
    example: '{"project":"CSBuddy","tags":["web","data"],"build":{"id":42}}',
    button: 'Run',
    modes: ['Ascending', 'Descending']
  },
  'json-flat': {
    label: 'JSON',
    example: '{"project":"CSBuddy","tags":["web","data"],"build":{"id":42}}',
    button: 'Run'
  },
  'json-pointer': {
    label: 'JSON',
    example: '{"project":"CSBuddy","tags":["web","data"],"build":{"id":42}}',
    button: 'Run',
    other: 'Pointer',
    second: '/tags/1'
  },
  'json-merge': {
    label: 'Original JSON',
    example: '{"project":"CSBuddy","tags":["web","data"],"build":{"id":42}}',
    button: 'Run',
    other: 'Merge patch',
    second: '{"tags":null,"build":{"id":43}}'
  },
  'json-types': {
    label: 'JSON',
    example: '{"project":"CSBuddy","tags":["web","data"],"build":{"id":42}}',
    button: 'Run'
  },
  'json-schema': {
    label: 'JSON',
    example: '{"project":"CSBuddy","tags":["web","data"],"build":{"id":42}}',
    button: 'Run'
  },
  'json-lines': {
    label: 'JSON array or NDJSON',
    example: '[{"name":"Go","year":2009},{"name":"Rust","year":2010}]',
    button: 'Run',
    modes: ['Array to NDJSON', 'NDJSON to array']
  },
  'json-string': {
    label: 'Text or JSON string',
    example: 'Hello,\n"developer"',
    button: 'Run',
    modes: ['Escape', 'Unescape']
  },
  'json-pick': {
    label: 'Array of objects',
    example: '[{"name":"Go","year":2009},{"name":"Rust","year":2010}]',
    button: 'Run',
    other: 'Comma-separated fields',
    second: 'name'
  },
  'json-summary': {
    label: 'JSON',
    example: '{"project":"CSBuddy","tags":["web","data"],"build":{"id":42}}',
    button: 'Run'
  },
  'json-query': {
    label: 'Flat JSON object',
    example: '{"q":"hello world","tag":["css","html"]}',
    button: 'Run'
  },
  yaml: {
    label: 'YAML or JSON',
    example: 'project: CSBuddy\ntags:\n  - web\n  - data',
    button: 'Run',
    modes: ['YAML to JSON', 'JSON to YAML']
  },
  toml: {
    label: 'TOML or JSON',
    example: 'project = "CSBuddy"\ntags = ["web", "data"]',
    button: 'Run',
    modes: ['TOML to JSON', 'JSON to TOML']
  },
  'yaml-toml': {
    label: 'YAML or TOML',
    example: 'project: CSBuddy\ntags:\n  - web\n  - data',
    button: 'Run',
    modes: ['YAML to TOML', 'TOML to YAML']
  },
  'yaml-format': {
    label: 'YAML',
    example: 'items: [one, two, three]',
    button: 'Run',
    modes: ['2 spaces', '4 spaces', 'Validate']
  },
  'toml-format': {
    label: 'TOML',
    example: '[app]\nport=8080',
    button: 'Run',
    modes: ['Format', 'Validate']
  },
  csv: {
    label: 'CSV or JSON',
    example: 'name,year\nGo,2009\nRust,2010',
    button: 'Run',
    modes: ['CSV to JSON', 'JSON to CSV']
  },
  tsv: {
    label: 'TSV or JSON',
    example: 'name\tyear\nGo\t2009\nRust\t2010',
    button: 'Run',
    modes: ['TSV to JSON', 'JSON to TSV']
  },
  'csv-delimiter': {
    label: 'Delimited table',
    example: 'name,year\nGo,2009\nRust,2010',
    button: 'Run',
    modes: ['Tab', 'Semicolon', 'Pipe', 'Comma']
  },
  'csv-table': { label: 'CSV', example: 'name,year\nGo,2009\nRust,2010', button: 'Run' },
  'csv-transpose': { label: 'CSV', example: 'name,year\nGo,2009\nRust,2010', button: 'Run' },
  'csv-stats': { label: 'CSV', example: 'name,year\nGo,2009\nRust,2010', button: 'Run' },
  'csv-column': {
    label: 'CSV',
    example: 'name,year\nGo,2009\nRust,2010',
    button: 'Run',
    other: 'Column name',
    second: 'name'
  },
  'csv-sort': {
    label: 'CSV',
    example: 'name,year\nGo,2009\nRust,2010',
    button: 'Run',
    modes: ['Ascending', 'Descending'],
    other: 'Column name',
    second: 'year'
  },
  sql: {
    label: 'SQL',
    example:
      'select name, count(*) as n from events where active = true group by name order by n desc;',
    button: 'Format',
    modes: ['SQL', 'PostgreSQL', 'MySQL', 'SQLite'],
    note: 'Formats the statement locally without running it.'
  },
  markdown: {
    label: 'Markdown',
    example: '# Build notes\n\n- **Fast**\n- Local',
    button: 'Run',
    note: 'Output is untrusted source text. Review it before publishing.'
  },
  qr: {
    label: 'Message or URL',
    example: 'https://csbuddy.dev/start',
    button: 'Generate',
    modes: ['Medium', 'High', 'Low'],
    note: 'Choose error correction. Use up to 1,000 UTF-8 bytes.'
  },
  case: {
    label: 'Text',
    example: 'helloWorld API v2',
    button: 'Run',
    modes: [
      'camelCase',
      'PascalCase',
      'snake_case',
      'kebab-case',
      'CONSTANT_CASE',
      'Title Case',
      'lowercase',
      'UPPERCASE',
      'dot.case',
      'Sentence case'
    ]
  },
  slug: {
    label: 'Page title',
    example: 'Déjà vu & CSS — a guide',
    button: 'Run',
    modes: ['Unicode', 'ASCII']
  },
  count: { label: 'Text', example: 'Building better APIs with CSBuddy 🚀', button: 'Run' },
  frequency: {
    label: 'Text',
    example: 'Ship quick. Test well. Ship often.',
    button: 'Run',
    modes: ['Ignore case', 'Match case']
  },
  sort: {
    label: 'Lines',
    example: 'banana\napple\npear\napple\norange',
    button: 'Run',
    modes: ['Natural', 'Alphabetical', 'Descending', 'Length']
  },
  dedupe: {
    label: 'Lines',
    example: 'banana\napple\npear\napple\norange',
    button: 'Run',
    modes: ['Keep first', 'Repeated only', 'Occurring once']
  },
  whitespace: {
    label: 'Text',
    example: ' a     b   \n\n    c  ',
    button: 'Run',
    modes: ['Trim lines', 'Remove empty lines', 'Collapse spaces', 'Normalize all']
  },
  reverse: {
    label: 'Text',
    example: 'Building better APIs with CSBuddy 🚀',
    button: 'Run',
    modes: ['Graphemes', 'Words', 'Lines']
  },
  'number-lines': {
    label: 'Text',
    example: 'banana\napple\npear\napple\norange',
    button: 'Run',
    modes: ['Add numbers', 'Remove numbers']
  },
  'wrap-lines': {
    label: 'Lines',
    example: 'banana\napple\npear\napple\norange',
    button: 'Run',
    other: 'Wrap pattern using {}',
    second: '<li>{}</li>'
  },
  replace: {
    label: 'Text',
    example: 'Building better APIs with CSBuddy 🚀',
    button: 'Run',
    other: 'Find on the first line, replacement below',
    second: 'APIs\napps'
  },
  split: {
    label: 'Text',
    example: 'api,db,worker',
    button: 'Run',
    modes: ['Split to lines', 'Join lines'],
    other: 'Separator',
    second: ','
  },
  'filter-lines': {
    label: 'Lines',
    example: 'banana\napple\npear\napple\norange',
    button: 'Run',
    modes: ['Include', 'Exclude'],
    other: 'Contains',
    second: 'an'
  },
  sets: {
    label: 'First list',
    example: 'banana\napple\npear\napple\norange',
    button: 'Run',
    modes: ['Intersection', 'Union', 'First only', 'Second only', 'Symmetric difference'],
    other: 'Second list',
    second: 'apple\nmelon\npear'
  },
  shuffle: {
    label: 'Lines',
    example: 'banana\napple\npear\napple\norange',
    button: 'Run',
    modes: ['Shuffle', 'Pick one']
  },
  indent: {
    label: 'Text',
    example: 'function demo() {\n\treturn 42\n}',
    button: 'Run',
    modes: ['Indent 2', 'Indent 4', 'Outdent 2', 'Tabs to spaces', 'Spaces to tabs']
  },
  truncate: {
    label: 'Text',
    example: 'Building better APIs with CSBuddy 🚀',
    button: 'Run',
    other: 'Maximum graphemes including ellipsis',
    second: '20'
  },
  wrap: {
    label: 'Text',
    example: 'Building better APIs with CSBuddy 🚀',
    button: 'Run',
    other: 'Target width',
    second: '15'
  },
  repeat: {
    label: 'Text',
    example: 'hello',
    button: 'Run',
    modes: ['Lines', 'Spaces', 'None'],
    other: 'Repetitions',
    second: '4'
  },
  normalize: {
    label: 'Unicode text',
    example: 'Café',
    button: 'Run',
    modes: ['NFC', 'NFD', 'NFKC', 'NFKD']
  },
  invisible: { label: 'Text', example: 'Code\twith​ spaces\nand tabs', button: 'Run' },
  extract: {
    label: 'Text',
    example: 'See https://csbuddy.dev and https://example.org',
    button: 'Run',
    modes: ['URLs', 'Email addresses', 'Numbers', 'HEX colors']
  },
  hex: {
    label: 'UTF-8 text or hex',
    example: 'İstanbul ☕',
    button: 'Run',
    modes: ['Encode', 'Decode']
  },
  binary: {
    label: 'Text or binary',
    example: 'İstanbul ☕',
    button: 'Run',
    modes: ['Encode', 'Decode']
  },
  decimal: {
    label: 'Text or decimal bytes',
    example: 'İstanbul ☕',
    button: 'Run',
    modes: ['Encode', 'Decode']
  },
  unicode: {
    label: 'Text or U+ codes',
    example: 'İstanbul ☕',
    button: 'Run',
    modes: ['Encode', 'Decode']
  },
  'unicode-escape': {
    label: 'Text or escape sequences',
    example: 'İstanbul ☕',
    button: 'Run',
    modes: ['Encode', 'Decode']
  },
  base64url: {
    label: 'Text or Base64URL',
    example: 'İstanbul ☕',
    button: 'Run',
    modes: ['Encode', 'Decode']
  },
  base32: {
    label: 'Text or Base32',
    example: 'İstanbul ☕',
    button: 'Run',
    modes: ['Encode', 'Decode']
  },
  entities: {
    label: 'HTML',
    example: '<button>Save & exit</button>',
    button: 'Run',
    modes: ['Escape', 'Unescape']
  },
  morse: {
    label: 'Message or code',
    example: 'Hello 2027',
    button: 'Run',
    modes: ['Encode', 'Decode']
  },
  phonetic: { label: 'Letters and digits', example: 'CSB 42', button: 'Run' },
  'data-uri': {
    label: 'Text or data URL',
    example: 'Hello, local tools!',
    button: 'Run',
    modes: ['Encode', 'Decode']
  },
  digest: {
    label: 'Text',
    example: 'abc',
    button: 'Calculate',
    modes: ['SHA-256', 'SHA-384', 'SHA-512'],
    note: 'For comparing content. Do not enter passwords.'
  },
  'url-parts': {
    label: 'Absolute URL',
    example: 'https://example.org:8080/docs?q=css&q=html#intro',
    button: 'Run'
  },
  'url-clean': {
    label: 'Web URL',
    example: 'https://example.org/?utm_source=mail&id=1&gclid=sample',
    button: 'Run'
  },
  params: { label: 'Query string', example: '?q=fast+tools&tag=js&tag=go', button: 'Run' },
  'url-resolve': {
    label: 'Path',
    example: '../assets/logo.svg',
    button: 'Run',
    other: 'Base URL',
    second: 'https://example.org/app/docs/'
  },
  headers: {
    label: 'Header lines',
    example: 'Content-Type: application/json\nAccept: text/plain\nAccept: application/json',
    button: 'Run'
  },
  cookies: {
    label: 'Sample header',
    example: 'theme=dark; locale=en%2DUS',
    button: 'Run',
    modes: ['Raw', 'Percent decode'],
    note: 'Use sample data only. Avoid pasting real session cookies.'
  },
  punycode: { label: 'Domain', example: 'münchen.example', button: 'Run' },
  ipv4: { label: 'IPv4 or decimal integer', example: '192.0.2.42', button: 'Run' },
  cidr: { label: 'IPv4 CIDR', example: '192.0.2.13/27', button: 'Run' },
  path: { label: 'File path', example: '/home/example/docs/data.json', button: 'Run' },
  mailto: {
    label: 'Email address',
    example: 'hello@example.org',
    button: 'Run',
    other: 'Subject, then body on the next lines',
    second: 'First draft\nReady for review?'
  },
  'regex-escape': { label: 'Literal text', example: 'a.b + foo(bar)?', button: 'Run' },
  env: {
    label: 'Sample settings',
    example: 'PORT=8080\nMODE="preview"',
    button: 'Run',
    note: 'One assignment per line. No expansion or inline comments. Use sample values.'
  },
  chmod: { label: 'Mode', example: '755', button: 'Run' },
  semver: { label: 'Version', example: '1.4.0-rc.1+build.123', button: 'Run' },
  'css-units': {
    label: 'Size',
    example: '24',
    button: 'Run',
    modes: ['PX to REM', 'REM to PX'],
    other: 'Root size in pixels',
    second: '16'
  },
  aspect: {
    label: 'Width × height',
    example: '1920x1080',
    button: 'Run',
    modes: ['Target width', 'Target height'],
    other: 'Target pixels',
    second: '720'
  },
  contrast: {
    label: 'Foreground HEX',
    example: '#87efd3',
    button: 'Run',
    other: 'Background HEX',
    second: '#101824'
  },
  palette: {
    label: 'Base HEX',
    example: '#50c9ab',
    button: 'Run',
    modes: ['Complementary', 'Analogous', 'Triadic', 'Square']
  },
  shades: { label: 'Base HEX', example: '#735edc', button: 'Run' },
  mix: {
    label: 'First HEX',
    example: '#31d5ae',
    button: 'Run',
    modes: ['50%', '10%', '25%', '75%', '90%'],
    other: 'Second HEX',
    second: '#9b80fc'
  },
  gradient: {
    label: 'HEX colors',
    example: '#161e45 #7060d0 #4cf4c4',
    button: 'Run',
    modes: ['To right', 'To bottom', 'Diagonal', 'Radial']
  },
  variables: {
    label: 'HEX colors',
    example: '#84ffdf, #a89cff, #162736',
    button: 'Run',
    other: 'Variable prefix',
    second: 'brand'
  },
  shadow: {
    label: 'Shadow HEX',
    example: '#132e69',
    button: 'Run',
    modes: ['Small', 'Medium', 'Large', 'Glow']
  },
  border: { label: 'One to four radii', example: '24px 8px 64px 12px', button: 'Run' },
  zone: {
    label: 'ISO timestamp with offset',
    example: '2026-08-18T10:30:00Z',
    button: 'Run',
    other: 'Time zones, one per line',
    second: 'Europe/Istanbul\nAmerica/New_York\nAsia/Tokyo'
  },
  'date-diff': {
    label: 'From ISO date',
    example: '2026-01-01',
    button: 'Run',
    other: 'To ISO date',
    second: '2027-01-01'
  },
  'date-shift': {
    label: 'ISO date',
    example: '2026-12-24',
    button: 'Run',
    modes: ['Days', 'Hours', 'Minutes', 'Seconds'],
    other: 'Signed amount',
    second: '8'
  },
  week: { label: 'ISO date', example: '2027-01-01', button: 'Run' },
  ordinal: { label: 'ISO date', example: '2026-08-18', button: 'Run' },
  duration: {
    label: 'Time or seconds',
    example: '25:15:09',
    button: 'Run',
    modes: ['HH:MM:SS', 'Seconds']
  },
  'http-date': {
    label: 'Date',
    example: '2026-01-01T12:00:00Z',
    button: 'Run',
    modes: ['ISO to HTTP', 'HTTP to ISO']
  },
  stats: { label: 'Numbers', example: '2 3 5 7 11 13 17 19', button: 'Run' },
  percent: {
    label: 'First value',
    example: '15',
    button: 'Run',
    modes: ['A percent of B', 'A as percent of B', 'Change from A to B'],
    other: 'Second value',
    second: '240'
  },
  ratio: { label: 'Ratio', example: '1920:1080', button: 'Run' },
  gcd: { label: 'Whole numbers', example: '24 36 60', button: 'Run' },
  roman: { label: 'Roman numeral or number', example: '2027', button: 'Run' },
  float: { label: 'Number', example: '0.1', button: 'Run', modes: ['Float32', 'Float64'] },
  range: {
    label: 'Start, end, step',
    example: '1, 21, 2',
    button: 'Run',
    modes: ['Lines', 'CSV', 'JSON']
  },
  round: {
    label: 'Numbers',
    example: '3.14159 2.71828 -0.456',
    button: 'Run',
    modes: ['Nearest', 'Floor', 'Ceil'],
    other: 'Decimal places',
    second: '2'
  },
  random: {
    label: 'Minimum and maximum',
    example: '1 100',
    button: 'Run',
    other: 'Count',
    second: '8'
  },
  matrix: {
    label: 'One row per line',
    example: '1 2\n3 4',
    button: 'Run',
    modes: ['Transpose', 'Multiply'],
    other: 'Second matrix for multiplication',
    second: '2 0\n0 2'
  },
  lorem: { label: 'Paragraphs', example: '3', button: 'Run', modes: ['English', 'Lorem ipsum'] },
  ulid: {
    label: 'Count',
    example: '5',
    button: 'Generate',
    note: 'Up to 100. Order within a single millisecond is random.'
  },
  ids: {
    label: 'Length',
    example: '16',
    button: 'Run',
    modes: ['URL safe', 'Hex', 'Digits'],
    other: 'Count',
    second: '4'
  },
  'uuid-info': { label: 'UUID', example: 'baf4a803-a4f2-4949-9bc9-fdbfe0677e56', button: 'Run' },
  mock: { label: 'Rows', example: '6', button: 'Run', modes: ['Users', 'Products', 'Events'] },
  gitignore: {
    label: 'Stacks, separated by spaces',
    example: 'node python macos vscode',
    button: 'Run',
    note: 'Choose node, python, rust, go, java, dotnet, macos, windows, vscode or idea.'
  },
  readme: {
    label: 'Project name',
    example: 'Orbit',
    button: 'Run',
    other: 'One-line description',
    second: 'A small task tracker.'
  },
  bytes: {
    label: 'Value',
    example: '1024',
    button: 'Convert',
    modes: ['B', 'bit', 'kB', 'MB', 'GB', 'TB', 'PB', 'KiB', 'MiB', 'GiB', 'TiB', 'PiB']
  },
  bandwidth: {
    label: 'Value',
    example: '100',
    button: 'Convert',
    modes: ['Mbps', 'kbps', 'Gbps', 'bps', 'MB/s', 'MiB/s', 'GB/s']
  },
  'time-units': {
    label: 'Value',
    example: '3600',
    button: 'Convert',
    modes: ['s', 'ns', 'µs', 'ms', 'min', 'h', 'days', 'weeks']
  },
  'frequency-hz': {
    label: 'Value',
    example: '440',
    button: 'Convert',
    modes: ['Hz', 'kHz', 'MHz', 'GHz', 'rpm']
  },
  angle: {
    label: 'Value',
    example: '180',
    button: 'Convert',
    modes: ['deg', 'rad', 'turn', 'grad']
  },
  length: {
    label: 'Value',
    example: '1',
    button: 'Convert',
    modes: ['m', 'mm', 'cm', 'km', 'in', 'ft', 'yd', 'mi', 'nmi']
  },
  mass: {
    label: 'Value',
    example: '75',
    button: 'Convert',
    modes: ['kg', 'mg', 'g', 't', 'lb', 'oz']
  },
  speed: {
    label: 'Value',
    example: '100',
    button: 'Convert',
    modes: ['km/h', 'm/s', 'mph', 'knots']
  },
  area: {
    label: 'Value',
    example: '100',
    button: 'Convert',
    modes: ['m²', 'cm²', 'km²', 'ft²', 'acre', 'ha']
  },
  volume: {
    label: 'Value',
    example: '1',
    button: 'Convert',
    modes: ['L', 'mL', 'm³', 'US gal', 'US fl oz']
  },
  pressure: {
    label: 'Value',
    example: '1',
    button: 'Convert',
    modes: ['bar', 'Pa', 'kPa', 'MPa', 'atm', 'psi']
  },
  energy: {
    label: 'Value',
    example: '1',
    button: 'Convert',
    modes: ['kWh', 'Wh', 'J', 'kJ', 'cal', 'kcal']
  },
  power: {
    label: 'Value',
    example: '1000',
    button: 'Convert',
    modes: ['W', 'mW', 'kW', 'MW', 'hp']
  },
  temperature: { label: 'Value', example: '20', button: 'Convert', modes: ['°C', '°F', 'K'] },
  javascript: {
    label: 'JavaScript or JSX',
    example: 'const labels=items.map(i=>i.name);',
    button: 'Format',
    modes: ['2 spaces', '4 spaces', 'Tabs'],
    note: 'Uses Prettier locally. Embedded code is left alone.'
  },
  typescript: {
    label: 'TypeScript or TSX',
    example: 'type User={id:number,name:string};',
    button: 'Format',
    modes: ['2 spaces', '4 spaces', 'Tabs'],
    note: 'Uses Prettier locally. Embedded code is left alone.'
  },
  'html-format': {
    label: 'HTML',
    example: '<main><h1>Hello</h1><p>CSBuddy</p></main>',
    button: 'Format',
    modes: ['2 spaces', '4 spaces', 'Tabs'],
    note: 'Uses Prettier locally. Embedded code is left alone.'
  },
  'css-format': {
    label: 'CSS',
    example: '.card{color:teal;display:grid;gap:1rem}',
    button: 'Format',
    modes: ['2 spaces', '4 spaces', 'Tabs'],
    note: 'Uses Prettier locally. Embedded code is left alone.'
  },
  scss: {
    label: 'SCSS',
    example: '$gap:1rem;.box{padding:$gap;&:hover{opacity:.7}}',
    button: 'Format',
    modes: ['2 spaces', '4 spaces', 'Tabs'],
    note: 'Uses Prettier locally. Embedded code is left alone.'
  },
  less: {
    label: 'Less',
    example: '@color:teal;.demo{color:@color}',
    button: 'Format',
    modes: ['2 spaces', '4 spaces', 'Tabs'],
    note: 'Uses Prettier locally. Embedded code is left alone.'
  },
  graphql: {
    label: 'GraphQL',
    example: 'query Users{users{id name}}',
    button: 'Format',
    modes: ['2 spaces', '4 spaces', 'Tabs'],
    note: 'Uses Prettier locally. Embedded code is left alone.'
  },
  'markdown-format': {
    label: 'Markdown',
    example: '# Demo\n\n|a|b|\n|---|---|\n|hello|world|',
    button: 'Format',
    modes: ['2 spaces', '4 spaces', 'Tabs'],
    note: 'Uses Prettier locally. Embedded code is left alone.'
  },
  vue: {
    label: 'Vue source',
    example: '<template><div>{{message}}</div></template>',
    button: 'Format',
    modes: ['2 spaces', '4 spaces', 'Tabs'],
    note: 'Uses Prettier locally. Embedded code is left alone.'
  },
  angular: {
    label: 'Angular template',
    example: '<section><p>{{ user.name }}</p></section>',
    button: 'Format',
    modes: ['2 spaces', '4 spaces', 'Tabs'],
    note: 'Uses Prettier locally. Embedded code is left alone.'
  },
  jsonc: {
    label: 'JSONC',
    example: '{// package\n"version":1,}',
    button: 'Format',
    modes: ['2 spaces', '4 spaces', 'Tabs'],
    note: 'Uses Prettier locally. Embedded code is left alone.'
  },
  json5: {
    label: 'JSON5',
    example: "{name:'Ada', age:36,}",
    button: 'Format',
    modes: ['2 spaces', '4 spaces', 'Tabs'],
    note: 'Uses Prettier locally. Embedded code is left alone.'
  },
  glimmer: {
    label: 'Glimmer template',
    example: '<p>{{@title}}</p>',
    button: 'Format',
    modes: ['2 spaces', '4 spaces', 'Tabs'],
    note: 'Uses Prettier locally. Embedded code is left alone.'
  },
  flow: {
    label: 'Flow source',
    example: 'function inc(n:number):number{return n+1}',
    button: 'Format',
    modes: ['2 spaces', '4 spaces', 'Tabs'],
    note: 'Uses Prettier locally. Embedded code is left alone.'
  },
  'json-repair': {
    label: 'Broken JSON',
    example: "{name:'Ada',tags:[1,2,]}",
    button: 'Run',
    note: 'Review repairs before using the output.'
  },
  'json-diff': {
    label: 'Original JSON',
    example: '{"ok":false,"x":0}',
    button: 'Run',
    other: 'Target JSON',
    second: '{"ok":true,"age":3}',
    note: 'Arrays are replaced as a whole. Paths use JSON Pointer.'
  },
  'json-key-case': {
    label: 'JSON',
    example: '{"user_id":12,"displayName":"Ada"}',
    button: 'Run',
    modes: ['camelCase', 'snake_case', 'kebab-case', 'PascalCase']
  },
  'json-paths': { label: 'JSON', example: '{"tags":["Go","JS"],"age":42}', button: 'Run' },
  'json-clean': {
    label: 'JSON',
    example: '{"x":null,"y":[],"z":0,"a":false}',
    button: 'Run',
    modes: ['Drop nulls', 'Drop empty values']
  },
  'json-invert': {
    label: 'Object with string values',
    example: '{"en":"English","tr":"Turkish"}',
    button: 'Run'
  },
  'json-group': {
    label: 'JSON array',
    example: '[{"lang":"Go","id":2},{"lang":"JS","id":1}]',
    button: 'Run',
    other: 'Group by',
    second: 'lang'
  },
  'json-filter': {
    label: 'JSON array',
    example: '[{"ok":true},{"ok":false}]',
    button: 'Run',
    other: 'Field and JSON value',
    second: 'ok=true'
  },
  'json-order': {
    label: 'JSON array',
    example: '[{"score":10},{"score":3}]',
    button: 'Run',
    other: 'Sort field',
    second: 'score',
    modes: ['Ascending', 'Descending']
  },
  'json-unique': {
    label: 'JSON array',
    example: '[1,1,{"a":1,"b":2},{"b":2,"a":1}]',
    button: 'Run'
  },
  'json-index': {
    label: 'JSON array',
    example: '[{"id":2,"n":"Ada"},{"id":4,"n":"Sam"}]',
    button: 'Run',
    other: 'Index field',
    second: 'id'
  },
  'json-transpose': {
    label: 'JSON',
    example: '[{"a":1,"b":2},{"a":3,"b":4}]',
    button: 'Run',
    modes: ['Rows to columns', 'Columns to rows']
  },
  'json-fields': { label: 'JSON array', example: '[{"a":1,"b":false},{"a":"1"}]', button: 'Run' },
  'json-chunks': {
    label: 'JSON array',
    example: '[1,2,3,4,5]',
    button: 'Run',
    other: 'Elements per batch',
    second: '2'
  },
  'json-array-lines': {
    label: 'JSON array or lines',
    example: '["one","two","three"]',
    button: 'Run',
    modes: ['JSON to lines', 'Lines to JSON']
  },
  'json-rename': {
    label: 'JSON',
    example: '{"name":"Ada","id":5}',
    button: 'Run',
    other: 'Rename map',
    second: '{"name":"displayName"}'
  },
  'json-reverse': {
    label: 'JSON array',
    example: '[1,[2,3],4]',
    button: 'Run',
    modes: ['Top level', 'Every array']
  },
  'json-pluck': {
    label: 'JSON',
    example: '{"id":1,"users":[{"id":2}]}',
    button: 'Run',
    other: 'Key to find',
    second: 'id'
  },
  'json-enum': { label: 'JSON array', example: '["a","b","a",false]', button: 'Run' },
  'json-entries': {
    label: 'JSON',
    example: '{"red":2,"blue":1}',
    button: 'Run',
    modes: ['Object to pairs', 'Pairs to object']
  },
  'csv-filter': {
    label: 'CSV',
    example: 'name,team,score\nLin,blue,3\nSam,red,9\nAda,blue,5',
    button: 'Run',
    other: 'Column=value',
    second: 'team=blue',
    modes: ['Keep', 'Exclude']
  },
  'csv-select': {
    label: 'CSV',
    example: 'name,team,score\nLin,blue,3\nSam,red,9\nAda,blue,5',
    button: 'Run',
    other: 'Column names, one per line',
    second: 'score\nname',
    modes: ['Keep', 'Drop']
  },
  'csv-dedupe': {
    label: 'CSV',
    example: 'name,team,score\nLin,blue,3\nSam,red,9\nAda,blue,5',
    button: 'Run',
    other: 'Column name or leave blank for whole rows',
    second: 'team'
  },
  'csv-frequency': {
    label: 'CSV',
    example: 'name,team,score\nLin,blue,3\nSam,red,9\nAda,blue,5',
    button: 'Run',
    other: 'Column',
    second: 'team'
  },
  'csv-aggregate': {
    label: 'CSV',
    example: 'name,team,score\nLin,blue,3\nSam,red,9\nAda,blue,5',
    button: 'Run',
    other: 'Group and value columns on separate lines',
    second: 'team\nscore'
  },
  'csv-number': {
    label: 'CSV',
    example: 'name,team,score\nLin,blue,3\nSam,red,9\nAda,blue,5',
    button: 'Run',
    other: 'First row number',
    second: '1'
  },
  'csv-slice': {
    label: 'CSV',
    example: 'name,team,score\nLin,blue,3\nSam,red,9\nAda,blue,5',
    button: 'Run',
    other: 'First and last row',
    second: '1 2'
  },
  'csv-merge': {
    label: 'CSV',
    example: 'name,team,score\nLin,blue,3\nSam,red,9\nAda,blue,5',
    button: 'Run',
    other: 'Second CSV',
    second: 'team,name,score\nred,Emre,9'
  },
  'csv-join': {
    label: 'Left CSV',
    example: 'name,team,score\nLin,blue,3\nSam,red,9\nAda,blue,5',
    button: 'Run',
    other: 'Right CSV with key in its first column',
    second: 'team,lead\nblue,Mae\nred,Tao',
    modes: ['Left join', 'Inner join']
  },
  'csv-trim': { label: 'CSV', example: 'a,b\n"  hi  ",  ok', button: 'Run' },
  'csv-quotes': {
    label: 'CSV',
    example: 'name,team,score\nLin,blue,3\nSam,red,9\nAda,blue,5',
    button: 'Run',
    modes: ['Quote all', 'Minimal']
  },
  'csv-check': {
    label: 'CSV',
    example: 'name,team,score\nLin,blue,3\nSam,red,9\nAda,blue,5',
    button: 'Run'
  },
  'csv-html': {
    label: 'CSV',
    example: 'name,team,score\nLin,blue,3\nSam,red,9\nAda,blue,5',
    button: 'Run'
  },
  'csv-xml': {
    label: 'CSV',
    example: 'name,team,score\nLin,blue,3\nSam,red,9\nAda,blue,5',
    button: 'Run'
  },
  'csv-sql': {
    label: 'CSV',
    example: 'name,team,score\nLin,blue,3\nSam,red,9\nAda,blue,5',
    button: 'Run',
    other: 'Simple table name',
    second: 'scores'
  },
  'csv-ndjson': {
    label: 'CSV',
    example: 'name,team,score\nLin,blue,3\nSam,red,9\nAda,blue,5',
    button: 'Run'
  },
  'csv-text': {
    label: 'CSV',
    example: 'name,team,score\nLin,blue,3\nSam,red,9\nAda,blue,5',
    button: 'Run'
  },
  'csv-formula': {
    label: 'CSV',
    example: 'name,value\nAda,=1+2',
    button: 'Run',
    note: 'Review output in the destination spreadsheet. Quoting alone does not disable formulas.'
  },
  'csv-redact': {
    label: 'CSV',
    example: 'name,team,score\nLin,blue,3\nSam,red,9\nAda,blue,5',
    button: 'Run',
    other: 'Column names, one per line',
    second: 'name'
  },
  'csv-clean': { label: 'CSV', example: 'id,skip,value\n1,,3\n2,,4', button: 'Run' },
  'csv-grid': {
    label: 'CSV',
    example: 'name,team,score\nLin,blue,3\nSam,red,9\nAda,blue,5',
    button: 'Run'
  },
  'csv-melt': {
    label: 'CSV',
    example: 'name,team,score\nLin,blue,3\nSam,red,9\nAda,blue,5',
    button: 'Run',
    other: 'Identifier column',
    second: 'name'
  },
  'char-frequency': { label: 'Text', example: 'banana 🍇🍇', button: 'Run' },
  ngrams: {
    label: 'Text',
    example: 'go to work and go to school',
    button: 'Run',
    other: 'Words per phrase',
    second: '2'
  },
  'reading-time': {
    label: 'Text',
    example: 'Small functions are easier to test.',
    button: 'Run',
    other: 'Words per minute',
    second: '220'
  },
  'sentence-list': {
    label: 'Text',
    example: 'Start here. What comes next? Let’s see!',
    button: 'Run'
  },
  'word-list': { label: 'Text', example: 'Hello, İstanbul! One-two.', button: 'Run' },
  longest: {
    label: 'Text',
    example: 'API browser compiler cache',
    button: 'Run',
    modes: ['Longest first', 'Shortest first']
  },
  'text-chunks': {
    label: 'Text',
    example: 'A🇹🇷BCD🧑‍💻E',
    button: 'Run',
    other: 'Characters per chunk',
    second: '2'
  },
  pad: {
    label: 'Lines',
    example: 'cat\ndog\notter',
    button: 'Run',
    other: 'Target width',
    second: '8',
    modes: ['Pad left', 'Pad right', 'Center']
  },
  align: {
    label: 'Text',
    example: 'id name items\n30 Lin 8\n5 Ada 42',
    button: 'Run',
    modes: ['Whitespace', 'Tabs']
  },
  'text-border': {
    label: 'Lines',
    example: 'CSBuddy\nDeveloper tools',
    button: 'Run',
    modes: ['Single', 'Double', 'ASCII']
  },
  numeronym: {
    label: 'Text',
    example: 'internationalization localization accessibility',
    button: 'Run'
  },
  initials: { label: 'Text', example: 'Ada Lovelace\nHyper Text Markup Language', button: 'Run' },
  diacritics: { label: 'Text', example: 'café déjà vu niño', button: 'Run' },
  'zalgo-clean': {
    label: 'Text',
    example: 'hé́́llō̄',
    button: 'Run',
    modes: ['Keep one', 'Remove repeated marks']
  },
  'line-endings': { label: 'Text', example: 'A\nB\nC', button: 'Run', modes: ['LF', 'CRLF', 'CR'] },
  'line-stats': { label: 'Text', example: 'hi\n你好\n👋', button: 'Run' },
  paragraphs: { label: 'Text', example: 'A long\nsentence.\n\nNext paragraph.', button: 'Run' },
  'line-range': {
    label: 'Lines',
    example: 'one\ntwo\nthree\nfour',
    button: 'Run',
    other: 'First and last line',
    second: '2 3',
    modes: ['Keep', 'Remove']
  },
  'line-sample': {
    label: 'Lines',
    example: 'one\ntwo\nthree\nfour',
    button: 'Run',
    other: 'Start and stride',
    second: '1 2'
  },
  'line-zip': {
    label: 'First list',
    example: 'Ada\nSam',
    button: 'Run',
    other: 'Second list',
    second: '1\n2',
    modes: ['Alternate', 'Side by side']
  },
  'line-counts': { label: 'Text', example: 'blue\ngreen\ngreen\nred', button: 'Run' },
  'line-move': {
    label: 'Lines',
    example: 'first\nsecond\nthird',
    button: 'Run',
    other: 'Steps up, negative for down',
    second: '1'
  },
  prefix: {
    label: 'Lines',
    example: 'src/app.ts\nsrc/index.ts',
    button: 'Run',
    modes: ['Prefix', 'Suffix']
  },
  cartesian: {
    label: 'Sizes or terms',
    example: 'small\nlarge',
    button: 'Run',
    other: 'Second list',
    second: 'tea\ncoffee'
  },
  'text-mask': {
    label: 'Lines',
    example: 'example-user',
    button: 'Run',
    other: 'Visible characters',
    second: '3',
    modes: ['Show last', 'Show first']
  },
  tabs: {
    label: 'Lines',
    example: '    let value = 4',
    button: 'Run',
    other: 'Spaces per tab',
    second: '4',
    modes: ['Spaces to tabs', 'Tabs to spaces']
  },
  'natural-sort': {
    label: 'Lines',
    example: 'img20.png\nimg2.png\nimg10.png',
    button: 'Run',
    modes: ['Ascending', 'Descending']
  },
  emoji: { label: 'Text', example: 'Ready 👩🏽‍💻 set 🚀 go 🇹🇷', button: 'Run' },
  'string-distance': {
    label: 'First text',
    example: 'kitten',
    button: 'Run',
    other: 'Second text',
    second: 'sitting'
  },
  palindrome: { label: 'Text', example: 'Never odd or even', button: 'Run' },
  anagram: {
    label: 'First phrase',
    example: 'silent',
    button: 'Run',
    other: 'Second phrase',
    second: 'listen'
  },
  'text-histogram': { label: 'Text', example: 'react bun go react go react', button: 'Run' },
  'word-sort': { label: 'Text', example: 'pear apple orange\ntwo three one', button: 'Run' },
  'text-grep': {
    label: 'Lines',
    example: 'info start\nerror timeout\ninfo retry',
    button: 'Run',
    other: 'Literal query',
    second: 'error',
    modes: ['Exact case', 'Ignore case']
  },
  'text-strip': {
    label: 'Text',
    example: 'A-123 🐝 B4',
    button: 'Run',
    modes: ['Letters', 'Digits', 'Alphanumeric', 'ASCII', 'Non-ASCII']
  },
  'image-convert': {
    label: 'Select a local picture or use the demo',
    example: 'Demo landscape',
    button: 'Run',
    note: 'PNG, JPEG or WebP up to 8 MB and 12 MP. Only the first frame is processed. Re-encoding removes original metadata.',
    modes: ['WebP', 'JPEG', 'PNG']
  },
  'image-resize': {
    label: 'Select a local picture or use the demo',
    example: 'Demo landscape',
    button: 'Run',
    note: 'PNG, JPEG or WebP up to 8 MB and 12 MP. Only the first frame is processed. Re-encoding removes original metadata.',
    other: 'Target width in pixels',
    second: '320'
  },
  'image-crop': {
    label: 'Select a local picture or use the demo',
    example: 'Demo landscape',
    button: 'Run',
    note: 'PNG, JPEG or WebP up to 8 MB and 12 MP. Only the first frame is processed. Re-encoding removes original metadata.',
    modes: ['1:1', '4:3', '16:9', '9:16', '3:2']
  },
  'image-rotate': {
    label: 'Select a local picture or use the demo',
    example: 'Demo landscape',
    button: 'Run',
    note: 'PNG, JPEG or WebP up to 8 MB and 12 MP. Only the first frame is processed. Re-encoding removes original metadata.',
    modes: ['90°', '180°', '270°']
  },
  'image-flip': {
    label: 'Select a local picture or use the demo',
    example: 'Demo landscape',
    button: 'Run',
    note: 'PNG, JPEG or WebP up to 8 MB and 12 MP. Only the first frame is processed. Re-encoding removes original metadata.',
    modes: ['Horizontal', 'Vertical']
  },
  'image-grayscale': {
    label: 'Select a local picture or use the demo',
    example: 'Demo landscape',
    button: 'Run',
    note: 'PNG, JPEG or WebP up to 8 MB and 12 MP. Only the first frame is processed. Re-encoding removes original metadata.'
  },
  'image-invert': {
    label: 'Select a local picture or use the demo',
    example: 'Demo landscape',
    button: 'Run',
    note: 'PNG, JPEG or WebP up to 8 MB and 12 MP. Only the first frame is processed. Re-encoding removes original metadata.'
  },
  'image-compress': {
    label: 'Select a local picture or use the demo',
    example: 'Demo landscape',
    button: 'Run',
    note: 'PNG, JPEG or WebP up to 8 MB and 12 MP. Only the first frame is processed. Re-encoding removes original metadata.',
    other: 'Quality from 1 to 100',
    second: '72',
    modes: ['JPEG', 'WebP']
  },
  'image-colors': {
    label: 'Select a local picture or use the demo',
    example: 'Demo landscape',
    button: 'Run',
    note: 'PNG, JPEG or WebP up to 8 MB and 12 MP. Only the first frame is processed. Re-encoding removes original metadata.'
  },
  'image-data': {
    label: 'Select a local picture or use the demo',
    example: 'Demo landscape',
    button: 'Run',
    note: 'PNG, JPEG or WebP up to 8 MB and 12 MP. Only the first frame is processed. Re-encoding removes original metadata.'
  },
  'image-opacity': {
    label: 'Select a local picture or use the demo',
    example: 'Demo landscape',
    button: 'Run',
    note: 'PNG, JPEG or WebP up to 8 MB and 12 MP. Only the first frame is processed. Re-encoding removes original metadata.',
    other: 'Opacity percentage',
    second: '60'
  },
  'image-pixelate': {
    label: 'Select a local picture or use the demo',
    example: 'Demo landscape',
    button: 'Run',
    note: 'PNG, JPEG or WebP up to 8 MB and 12 MP. Only the first frame is processed. Re-encoding removes original metadata.',
    other: 'Block size in pixels',
    second: '10'
  },
  'image-tint': {
    label: 'Select a local picture or use the demo',
    example: 'Demo landscape',
    button: 'Run',
    note: 'PNG, JPEG or WebP up to 8 MB and 12 MP. Only the first frame is processed. Re-encoding removes original metadata.',
    other: 'Shadow and highlight HEX colors',
    second: '#182334 #80eed1'
  },
  'image-threshold': {
    label: 'Select a local picture or use the demo',
    example: 'Demo landscape',
    button: 'Run',
    note: 'PNG, JPEG or WebP up to 8 MB and 12 MP. Only the first frame is processed. Re-encoding removes original metadata.',
    other: 'Threshold from 0 to 255',
    second: '120'
  },
  'image-background': {
    label: 'Select a local picture or use the demo',
    example: 'Demo landscape',
    button: 'Run',
    note: 'PNG, JPEG or WebP up to 8 MB and 12 MP. Only the first frame is processed. Re-encoding removes original metadata.',
    other: 'Background color',
    second: '#ffe6a3'
  },
  'image-avatar': {
    label: 'Select a local picture or use the demo',
    example: 'Demo landscape',
    button: 'Run',
    note: 'PNG, JPEG or WebP up to 8 MB and 12 MP. Only the first frame is processed. Re-encoding removes original metadata.'
  },
  'image-favicon': {
    label: 'Select a local picture or use the demo',
    example: 'Demo landscape',
    button: 'Run',
    note: 'PNG, JPEG or WebP up to 8 MB and 12 MP. Only the first frame is processed. Re-encoding removes original metadata.',
    modes: ['32', '16', '48', '64', '128', '180', '192', '512']
  },
  'image-ascii': {
    label: 'Select a local picture or use the demo',
    example: 'Demo landscape',
    button: 'Run',
    note: 'PNG, JPEG or WebP up to 8 MB and 12 MP. Only the first frame is processed. Re-encoding removes original metadata.',
    other: 'Columns from 10 to 160',
    second: '48'
  },
  'image-border': {
    label: 'Select a local picture or use the demo',
    example: 'Demo landscape',
    button: 'Run',
    note: 'PNG, JPEG or WebP up to 8 MB and 12 MP. Only the first frame is processed. Re-encoding removes original metadata.',
    other: 'Thickness and HEX color',
    second: '12 #80eed1'
  },
  'image-histogram': {
    label: 'Select a local picture or use the demo',
    example: 'Demo landscape',
    button: 'Run',
    note: 'PNG, JPEG or WebP up to 8 MB and 12 MP. Only the first frame is processed. Re-encoding removes original metadata.'
  },
  'image-sepia': {
    label: 'Select a local picture or use the demo',
    example: 'Demo landscape',
    button: 'Run',
    note: 'PNG, JPEG or WebP up to 8 MB and 12 MP. Only the first frame is processed. Re-encoding removes original metadata.'
  },
  'file-hash': {
    label: 'Text or local file',
    example: 'CSBuddy',
    button: 'Run',
    note: 'Type a sample or select a local file up to 8 MB. Processing stays in this tab.',
    modes: ['SHA-256', 'SHA-384', 'SHA-512']
  },
  'file-inspect': {
    label: 'Text or local file',
    example: 'File sample',
    button: 'Run',
    note: 'Type a sample or select a local file up to 8 MB. Processing stays in this tab.'
  },
  'file-base64': {
    label: 'Text or local file',
    example: 'CSBuddy',
    button: 'Run',
    note: 'Type a sample or select a local file up to 8 MB. Processing stays in this tab.'
  },
  'file-dump': {
    label: 'Text or local file',
    example: 'Example text \nSecond line',
    button: 'Run',
    note: 'Type a sample or select a local file up to 8 MB. Processing stays in this tab.'
  },
  'file-strings': {
    label: 'Text or local file',
    example: 'example.bin\nSample string',
    button: 'Run',
    note: 'Type a sample or select a local file up to 8 MB. Processing stays in this tab.',
    other: 'Minimum length',
    second: '5'
  },
  'file-histogram': {
    label: 'Text or local file',
    example: 'banana',
    button: 'Run',
    note: 'Type a sample or select a local file up to 8 MB. Processing stays in this tab.'
  },
  'file-utf8': {
    label: 'Text or local file',
    example: 'Hello 世界',
    button: 'Run',
    note: 'Type a sample or select a local file up to 8 MB. Processing stays in this tab.'
  },
  'file-crc': {
    label: 'Text or local file',
    example: '123456789',
    button: 'Run',
    note: 'Type a sample or select a local file up to 8 MB. Processing stays in this tab.'
  },
  'file-adler': {
    label: 'Text or local file',
    example: 'Wikipedia',
    button: 'Run',
    note: 'Type a sample or select a local file up to 8 MB. Processing stays in this tab.'
  },
  'file-lines': {
    label: 'Text or local file',
    example: 'A\nB\n',
    button: 'Run',
    note: 'Type a sample or select a local file up to 8 MB. Processing stays in this tab.'
  },
  'file-data-url': {
    label: 'Text or local file',
    example: 'CSBuddy',
    button: 'Run',
    note: 'Type a sample or select a local file up to 8 MB. Processing stays in this tab.'
  },
  'file-compress': {
    label: 'Text or local file',
    example: 'Hello CSBuddy',
    button: 'Run',
    note: 'Type a sample or select a local file up to 8 MB. Processing stays in this tab.'
  },
  'file-recover': {
    label: 'Text or local file',
    example: 'Q1NCdWRkeQ==',
    button: 'Run',
    note: 'Only decode data you trust. Downloaded files use the .bin extension.'
  },
  xml: {
    label: 'XML',
    example:
      '<books><book id="1"><title>Go</title><year>2024</year></book><book id="2"><title>Rust</title><year>2026</year></book></books>',
    button: 'Run',
    note: 'Data XML only. DTDs are disabled. Formatting normalizes whitespace and omits comments and processing instructions.',
    modes: ['Format', 'Validate']
  },
  'xml-json': {
    label: 'XML',
    example:
      '<books><book id="1"><title>Go</title><year>2024</year></book><book id="2"><title>Rust</title><year>2026</year></book></books>',
    button: 'Run',
    note: 'Data XML only. DTDs are disabled. Formatting normalizes whitespace and omits comments and processing instructions.'
  },
  'xml-flat': {
    label: 'XML',
    example:
      '<books><book id="1"><title>Go</title><year>2024</year></book><book id="2"><title>Rust</title><year>2026</year></book></books>',
    button: 'Run',
    note: 'Data XML only. DTDs are disabled. Formatting normalizes whitespace and omits comments and processing instructions.'
  },
  'xml-values': {
    label: 'XML',
    example:
      '<books><book id="1"><title>Go</title><year>2024</year></book><book id="2"><title>Rust</title><year>2026</year></book></books>',
    button: 'Run',
    note: 'Data XML only. DTDs are disabled. Formatting normalizes whitespace and omits comments and processing instructions.',
    other: 'Element name',
    second: 'title'
  },
  'xml-csv': {
    label: 'XML',
    example:
      '<books><book id="1"><title>Go</title><year>2024</year></book><book id="2"><title>Rust</title><year>2026</year></book></books>',
    button: 'Run',
    note: 'Data XML only. DTDs are disabled. Formatting normalizes whitespace and omits comments and processing instructions.'
  },
  'json-xml': {
    label: 'JSON',
    example: '{"user":"Ada","tags":["go","js"]}',
    button: 'Run',
    note: 'Data XML only. DTDs are disabled. Formatting normalizes whitespace and omits comments and processing instructions.'
  },
  'xml-escape': {
    label: 'Text',
    example: 'A & B <test>',
    button: 'Run',
    note: 'Data XML only. DTDs are disabled. Formatting normalizes whitespace and omits comments and processing instructions.',
    modes: ['Escape', 'Unescape']
  },
  'xml-attributes': {
    label: 'XML',
    example:
      '<books><book id="1"><title>Go</title><year>2024</year></book><book id="2"><title>Rust</title><year>2026</year></book></books>',
    button: 'Run',
    note: 'Data XML only. DTDs are disabled. Formatting normalizes whitespace and omits comments and processing instructions.',
    other: 'Attribute name',
    second: 'id'
  },
  'xml-stats': {
    label: 'XML',
    example:
      '<books><book id="1"><title>Go</title><year>2024</year></book><book id="2"><title>Rust</title><year>2026</year></book></books>',
    button: 'Run',
    note: 'Data XML only. DTDs are disabled. Formatting normalizes whitespace and omits comments and processing instructions.'
  },
  voltage: {
    label: 'Value',
    example: '12',
    button: 'Convert',
    modes: ['V', 'nV', 'µV', 'mV', 'kV', 'MV']
  },
  current: {
    label: 'Value',
    example: '12',
    button: 'Convert',
    modes: ['A', 'nA', 'µA', 'mA', 'kA', 'MA']
  },
  resistance: {
    label: 'Value',
    example: '12',
    button: 'Convert',
    modes: ['Ω', 'nΩ', 'µΩ', 'mΩ', 'kΩ', 'MΩ']
  },
  capacitance: {
    label: 'Value',
    example: '12',
    button: 'Convert',
    modes: ['µF', 'nF', 'pF', 'mF', 'F']
  },
  inductance: {
    label: 'Value',
    example: '12',
    button: 'Convert',
    modes: ['mH', 'H', 'µH', 'nH', 'pH']
  },
  conductance: {
    label: 'Value',
    example: '12',
    button: 'Convert',
    modes: ['S', 'nS', 'µS', 'mS', 'kS', 'MS']
  },
  charge: {
    label: 'Value',
    example: '12',
    button: 'Convert',
    modes: ['C', 'mC', 'µC', 'Ah', 'mAh', 'kAh']
  },
  magnetic: {
    label: 'Value',
    example: '12',
    button: 'Convert',
    modes: ['T', 'mT', 'µT', 'nT', 'G', 'mG']
  },
  flux: {
    label: 'Value',
    example: '12',
    button: 'Convert',
    modes: ['Wb', 'mWb', 'µWb', 'Mx', 'V·s']
  },
  force: {
    label: 'Value',
    example: '12',
    button: 'Convert',
    modes: ['N', 'mN', 'kN', 'dyn', 'kgf', 'lbf', 'ozf']
  },
  torque: {
    label: 'Value',
    example: '12',
    button: 'Convert',
    modes: ['N·m', 'N·cm', 'N·mm', 'kN·m', 'lbf·ft', 'lbf·in', 'kgf·m']
  },
  acceleration: {
    label: 'Value',
    example: '12',
    button: 'Convert',
    modes: ['m/s²', 'ft/s²', 'cm/s²', 'km/h/s', 'g₀']
  },
  density: {
    label: 'Value',
    example: '12',
    button: 'Convert',
    modes: ['kg/m³', 'g/L', 'g/cm³', 'kg/L', 'lb/ft³']
  },
  'volume-flow': {
    label: 'Value',
    example: '12',
    button: 'Convert',
    modes: ['L/min', 'm³/s', 'L/s', 'm³/h', 'US gal/min', 'ft³/min']
  },
  'mass-flow': {
    label: 'Value',
    example: '12',
    button: 'Convert',
    modes: ['kg/s', 'g/s', 'kg/h', 't/h', 'lb/min']
  },
  viscosity: {
    label: 'Value',
    example: '12',
    button: 'Convert',
    modes: ['Pa·s', 'mPa·s', 'P', 'cP']
  },
  'kinematic-viscosity': {
    label: 'Value',
    example: '12',
    button: 'Convert',
    modes: ['m²/s', 'mm²/s', 'St', 'cSt']
  },
  illumination: {
    label: 'Value',
    example: '12',
    button: 'Convert',
    modes: ['lx', 'klx', 'ph', 'fc']
  },
  typography: {
    label: 'Value',
    example: '12',
    button: 'Convert',
    modes: ['px', 'pt', 'pc', 'in', 'cm', 'mm', 'Q']
  },
  'pixel-density': {
    label: 'Value',
    example: '12',
    button: 'Convert',
    modes: ['ppi', 'px/cm', 'px/mm', 'px/m', 'dppx (CSS)']
  },
  concentration: {
    label: 'Value',
    example: '12',
    button: 'Convert',
    modes: ['ppm', 'ppb', 'ppt', '%', '‰', 'ratio']
  },
  'angular-speed': {
    label: 'Value',
    example: '12',
    button: 'Convert',
    modes: ['rad/s', 'deg/s', 'rev/s', 'rpm', 'rev/h']
  },
  'energy-density': {
    label: 'Value',
    example: '12',
    button: 'Convert',
    modes: ['J/m³', 'kJ/m³', 'Wh/L', 'kWh/m³', 'MJ/L']
  },
  'heat-capacity': {
    label: 'Value',
    example: '12',
    button: 'Convert',
    modes: ['J/(kg·K)', 'kJ/(kg·K)', 'J/(g·K)', 'cal/(g·K)']
  },
  'temperature-step': {
    label: 'Value',
    example: '12',
    button: 'Convert',
    modes: ['Δ°C', 'Δ°F', 'ΔK', 'Δ°R']
  },
  momentum: {
    label: 'Value',
    example: '12',
    button: 'Convert',
    modes: ['kg·m/s', 'g·cm/s', 'N·s', 'lb·ft/s']
  },
  'fuel-rate': {
    label: 'Value',
    example: '12',
    button: 'Convert',
    modes: ['L/100 km', 'L/km', 'US gal/100 mi', 'UK gal/100 mi']
  },
  'html-text': {
    label: 'HTML',
    example:
      '<title>Tools</title><h1 id="intro">Guide</h1><a class="nav" href="#intro">Start</a><img src="a.png" alt="Sample"><table><tr><td>1</td><td>One</td></tr></table>',
    button: 'Run'
  },
  'html-links': {
    label: 'HTML',
    example:
      '<title>Tools</title><h1 id="intro">Guide</h1><a class="nav" href="#intro">Start</a><img src="a.png" alt="Sample"><table><tr><td>1</td><td>One</td></tr></table>',
    button: 'Run'
  },
  'html-images': {
    label: 'HTML',
    example:
      '<title>Tools</title><h1 id="intro">Guide</h1><a class="nav" href="#intro">Start</a><img src="a.png" alt="Sample"><table><tr><td>1</td><td>One</td></tr></table>',
    button: 'Run'
  },
  'html-outline': {
    label: 'HTML',
    example:
      '<title>Tools</title><h1 id="intro">Guide</h1><a class="nav" href="#intro">Start</a><img src="a.png" alt="Sample"><table><tr><td>1</td><td>One</td></tr></table>',
    button: 'Run'
  },
  'html-meta': {
    label: 'HTML',
    example:
      '<title>Tools</title><h1 id="intro">Guide</h1><a class="nav" href="#intro">Start</a><img src="a.png" alt="Sample"><table><tr><td>1</td><td>One</td></tr></table>',
    button: 'Run'
  },
  'html-ids': {
    label: 'HTML',
    example:
      '<title>Tools</title><h1 id="intro">Guide</h1><a class="nav" href="#intro">Start</a><img src="a.png" alt="Sample"><table><tr><td>1</td><td>One</td></tr></table>',
    button: 'Run'
  },
  'html-css': {
    label: 'HTML',
    example:
      '<title>Tools</title><h1 id="intro">Guide</h1><a class="nav" href="#intro">Start</a><img src="a.png" alt="Sample"><table><tr><td>1</td><td>One</td></tr></table>',
    button: 'Run'
  },
  'html-table': {
    label: 'HTML',
    example:
      '<title>Tools</title><h1 id="intro">Guide</h1><a class="nav" href="#intro">Start</a><img src="a.png" alt="Sample"><table><tr><td>1</td><td>One</td></tr></table>',
    button: 'Run'
  },
  'html-data': {
    label: 'HTML',
    example: '<script type="application/ld+json">{"@type":"Article","name":"Demo"}</script>',
    button: 'Run'
  },
  'html-comments': { label: 'HTML', example: '<!-- release 1 --><p>News</p>', button: 'Run' },
  'html-toc': {
    label: 'HTML',
    example:
      '<title>Tools</title><h1 id="intro">Guide</h1><a class="nav" href="#intro">Start</a><img src="a.png" alt="Sample"><table><tr><td>1</td><td>One</td></tr></table>',
    button: 'Run'
  },
  'html-list': {
    label: 'Lines',
    example: 'One\nTwo\nThree',
    button: 'Run',
    modes: ['Unordered', 'Ordered']
  },
  'html-paragraphs': {
    label: 'Plain text',
    example: 'Go & Rust\n\nWorking together',
    button: 'Run'
  },
  'md-links': { label: 'Markdown', example: '[Docs](/docs)\n![Logo](/logo.svg)', button: 'Run' },
  'md-toc': {
    label: 'Markdown',
    example: '# Setup\n## Install packages\n## Run tests',
    button: 'Run'
  },
  'md-checklist': { label: 'Markdown', example: '- [x] Build\n- [ ] Test', button: 'Run' },
  'md-table': { label: 'Markdown', example: '|key|value|\n|---|---|\n|one|1|', button: 'Run' },
  'binary-search': {
    label: 'Sorted numbers',
    example: '1 4 9 12 15 21 34 55',
    button: 'Run',
    other: 'Target',
    second: '21'
  },
  'sort-trace': {
    label: 'Numbers',
    example: '9 4 6 1 8',
    button: 'Run',
    modes: ['Insertion', 'Selection', 'Bubble']
  },
  stack: { label: 'Operations', example: 'push A\npush B\npop\npeek', button: 'Run' },
  fifo: { label: 'Operations', example: 'enqueue A\nenqueue B\ndequeue\npeek', button: 'Run' },
  postfix: {
    label: 'Space-separated numbers and operators',
    example: '2 3 + 4 * 5 /',
    button: 'Run'
  },
  'base-bytes': {
    label: 'HEX bytes',
    example: '12345678 abcdef00',
    button: 'Run',
    modes: ['32 bits', '16 bits', '64 bits']
  },
  bits: { label: 'Two unsigned decimal integers', example: '42 19', button: 'Run' },
  'signed-bits': {
    label: 'Integer or bits',
    example: '-42',
    button: 'Run',
    other: 'Bit width',
    second: '8',
    modes: ['To bits', 'From bits']
  },
  popcount: { label: 'Unsigned decimal integer', example: '255', button: 'Run' },
  'gray-code': {
    label: 'Bit string',
    example: '11010',
    button: 'Run',
    modes: ['Encode', 'Decode']
  },
  hamming: {
    label: 'First sequence',
    example: '1011101',
    button: 'Run',
    other: 'Second sequence',
    second: '1001001'
  },
  logic: {
    label: 'Two input bits',
    example: '1 0',
    button: 'Run',
    modes: ['All input pairs', 'One pair']
  },
  rle: {
    label: 'Text or run pairs',
    example: 'aaabccccc',
    button: 'Run',
    modes: ['Encode', 'Decode']
  },
  fibonacci: { label: 'Number of terms', example: '20', button: 'Run' },
  factorial: { label: 'Nonnegative integer', example: '25', button: 'Run' },
  combinations: { label: 'n and k', example: '10 3', button: 'Run' },
  pascal: { label: 'Rows', example: '8', button: 'Run' },
  fraction: {
    label: 'First fraction',
    example: '3/4',
    button: 'Run',
    other: 'Second fraction',
    second: '2/3',
    modes: ['Add', 'Subtract', 'Multiply', 'Divide']
  },
  quadratic: { label: 'Coefficients a b c', example: '1 -5 6', button: 'Run' },
  interpolation: {
    label: 'Start and end for both ranges',
    example: '0 100 32 212',
    button: 'Run',
    other: 'Input value',
    second: '20'
  },
  vectors: {
    label: 'First vector',
    example: '1 2 3',
    button: 'Run',
    other: 'Second vector',
    second: '4 5 6'
  },
  'linear-regression': {
    label: 'One x y pair per line',
    example: '1 3\n2 4\n3 6\n4 8',
    button: 'Run'
  },
  percentiles: {
    label: 'Numbers',
    example: '2 5 6 9 10 12',
    button: 'Run',
    other: 'Percentiles from 0 to 100',
    second: '25 50 75 90 95 99'
  },
  'moving-average': {
    label: 'Numbers',
    example: '2 3 9 4 7 5',
    button: 'Run',
    other: 'Window size',
    second: '3'
  },
  'weighted-mean': {
    label: 'Values',
    example: '70 80 95',
    button: 'Run',
    other: 'Weights',
    second: '2 3 5'
  },
  cumulative: {
    label: 'Numbers',
    example: '8 15 12 21',
    button: 'Run',
    modes: ['Cumulative sum', 'Successive differences']
  },
  scientific: { label: 'Number', example: '1234567.89', button: 'Run' },
  'transfer-time': {
    label: 'Size in decimal MB',
    example: '250',
    button: 'Run',
    other: 'Megabits per second',
    second: '80'
  },
  'frame-time': {
    label: 'Value',
    example: '60',
    button: 'Run',
    modes: ['Frames per second', 'Milliseconds']
  },
  'storage-estimate': {
    label: 'Total kbps',
    example: '8000',
    button: 'Run',
    other: 'Duration in seconds',
    second: '120'
  },
  'pixel-size': {
    label: 'Width and height in pixels',
    example: '3840 2160',
    button: 'Run',
    other: 'Bits per pixel',
    second: '32'
  },
  ohm: {
    label: 'Voltage in volts',
    example: '12',
    button: 'Run',
    other: 'Resistance in ohms',
    second: '220'
  },
  'rate-limit': {
    label: 'Requests per window',
    example: '1000',
    button: 'Run',
    other: 'Seconds per window',
    second: '60'
  },
  amdahl: {
    label: 'Parallelizable share in percent',
    example: '90',
    button: 'Run',
    other: 'Workers',
    second: '8'
  },
  'cache-math': {
    label: 'Hit time and extra miss penalty in ns',
    example: '2 120',
    button: 'Run',
    other: 'Hit rate in percent',
    second: '96'
  },
  availability: {
    label: 'Availability percentage',
    example: '99.95',
    button: 'Run',
    other: 'Period in days',
    second: '30'
  },
  hsv: {
    label: 'HEX or HSV values',
    example: '#38bfa4',
    button: 'Run',
    modes: ['HEX to HSV', 'HSV to HEX']
  },
  cmyk: {
    label: 'HEX or four percentages',
    example: '#4781ef',
    button: 'Run',
    modes: ['HEX to CMYK', 'CMYK to HEX'],
    note: 'Uses an ideal subtractive model. Print profiles can differ.'
  },
  'color-invert': { label: 'HEX color', example: '#57dbce', button: 'Run' },
  'color-gray': { label: 'HEX color', example: '#5cc9ae', button: 'Run' },
  'color-opacity': { label: 'HEX color', example: '#5cc9ae', button: 'Run' },
  'color-ramp': {
    label: 'Two HEX colors',
    example: '#65e5ca #825aff',
    button: 'Run',
    other: 'Number of swatches',
    second: '8'
  },
  'color-extract': {
    label: 'CSS or text',
    example: 'body{color:#fff;background:#18191b}',
    button: 'Run'
  },
  readable: { label: 'Background HEX colors', example: '#66edcf #1f2430', button: 'Run' },
  luminance: { label: 'HEX color', example: '#64e0b9', button: 'Run' },
  composite: {
    label: 'Foreground and background HEX colors',
    example: '#2266cc #ffffff',
    button: 'Run',
    other: 'Opacity percent',
    second: '40'
  },
  'color-random': { label: 'Number of colors', example: '6', button: 'Run' },
  'fluid-type': {
    label: 'Minimum and maximum size in px',
    example: '16 32',
    button: 'Run',
    other: 'Viewport bounds in px',
    second: '375 1440'
  },
  'type-scale': {
    label: 'Base size in px',
    example: '16',
    button: 'Run',
    other: 'Scale ratio',
    second: '1.25'
  },
  'css-grid': {
    label: 'Card minimum in px',
    example: '240',
    button: 'Run',
    other: 'Gap in px',
    second: '16'
  },
  'css-flex': {
    label: 'Gap in px',
    example: '16',
    button: 'Run',
    modes: ['Row', 'Column', 'Space between', 'Center']
  },
  'css-columns': {
    label: 'Column count',
    example: '3',
    button: 'Run',
    other: 'Column gap in px',
    second: '24'
  },
  'css-bezier': { label: 'x1 y1 x2 y2', example: '0.2 0.8 0.3 1', button: 'Run' },
  'css-triangle': {
    label: 'Size in px',
    example: '24',
    button: 'Run',
    other: 'HEX color',
    second: '#78e8cb',
    modes: ['Up', 'Right', 'Down', 'Left']
  },
  'css-polygon': { label: 'Number of sides', example: '6', button: 'Run' },
  'css-stripes': {
    label: 'Two HEX colors',
    example: '#16483e #29685a',
    button: 'Run',
    other: 'Stripe width in px',
    second: '14',
    modes: ['Diagonal', 'Horizontal', 'Vertical']
  },
  'css-text-shadow': {
    label: 'HEX color',
    example: '#0f172a',
    button: 'Run',
    modes: ['Soft', 'Hard', 'Glow']
  },
  'css-focus': {
    label: 'HEX color',
    example: '#5de9ce',
    button: 'Run',
    other: 'Width in px',
    second: '3'
  },
  'css-button': {
    label: 'Background HEX color',
    example: '#5de9ce',
    button: 'Run',
    other: 'Radius in px',
    second: '10'
  },
  'css-spinner': {
    label: 'HEX color',
    example: '#5de9ce',
    button: 'Run',
    other: 'Diameter in px',
    second: '36'
  },
  'css-sprite': {
    label: 'Cell width and height in px',
    example: '32 32',
    button: 'Run',
    other: 'Columns and zero-based index',
    second: '8 19'
  },
  'css-media': {
    label: 'Widths in px',
    example: '480 768 1024',
    button: 'Run',
    modes: ['Minimum', 'Maximum']
  },
  'svg-placeholder': {
    label: 'Width and height',
    example: '800 420',
    button: 'Run',
    other: 'Background HEX',
    second: '#17463d'
  },
  'business-days': {
    label: 'Start date',
    example: '2027-01-01',
    button: 'Run',
    other: 'End date',
    second: '2027-01-18',
    note: 'Dates use UTC. Public holidays are included as weekdays.'
  },
  workday: { label: 'Date', example: '2027-01-01', button: 'Run', other: 'Weekdays', second: '5' },
  'month-grid': { label: 'Date', example: '2027-01-01', button: 'Run' },
  'leap-year': { label: 'Year', example: '2028', button: 'Run' },
  'ordinal-date': { label: 'Year and day (YYYY-DDD)', example: '2028-060', button: 'Run' },
  'date-range': {
    label: 'From',
    example: '2027-01-01',
    button: 'Run',
    other: 'Through',
    second: '2027-01-14',
    modes: ['Daily', 'Weekdays', 'Weekly']
  },
  period: {
    label: 'Date',
    example: '2027-05-19',
    button: 'Run',
    modes: ['Quarter', 'Month', 'Week', 'Year']
  },
  'epoch-list': {
    label: 'One integer per line',
    example: '1782518400\n1782604800',
    button: 'Run',
    modes: ['Seconds', 'Milliseconds']
  },
  'excel-date': {
    label: 'Serial day or date',
    example: '45292',
    button: 'Run',
    modes: ['To date', 'To serial'],
    note: 'Whole days from 1900 only. Serial 60 is a fictitious day.'
  },
  'julian-date': {
    label: 'UTC instant or Julian date',
    example: '2000-01-01T12:00:00Z',
    button: 'Run',
    modes: ['To Julian', 'To UTC']
  },
  'decimal-hours': {
    label: 'Duration or hours',
    example: '01:45:30',
    button: 'Run',
    modes: ['To decimal', 'To clock']
  },
  'sum-time': { label: 'HH:MM or HH:MM:SS per line', example: '01:30\n00:45:30', button: 'Run' },
  'world-clock': {
    label: 'UTC instant',
    example: '2027-05-01T15:00:00Z',
    button: 'Run',
    other: 'Time zones, one per line',
    second: 'Europe/Istanbul\nAmerica/New_York\nAsia/Tokyo'
  },
  'locale-date': {
    label: 'UTC instant',
    example: '2027-04-23T08:10:00Z',
    button: 'Run',
    other: 'Locale',
    second: 'tr-TR',
    modes: ['Full', 'Long', 'Medium', 'Short']
  },
  'chat-time': {
    label: 'UTC instant',
    example: '2027-01-01T00:00:00Z',
    button: 'Run',
    modes: ['Discord', 'Slack']
  },
  octal: { label: 'Text', example: 'Çay ☕', button: 'Run', modes: ['Encode', 'Decode'] },
  utf16: { label: 'Text', example: 'Hi 👋', button: 'Run', modes: ['Encode', 'Decode'] },
  'ascii-table': { label: 'First and last code (0–127)', example: '32 126', button: 'Run' },
  'byte-swap': {
    label: 'Hexadecimal bytes',
    example: '78 56 34 12',
    button: 'Run',
    other: 'Group size in bytes',
    second: '4'
  },
  'quoted-printable': {
    label: 'Text',
    example: 'Merhaba İstanbul!',
    button: 'Run',
    modes: ['Encode', 'Decode']
  },
  uri: {
    label: 'Text',
    example: 'https://example.com/Örnek sayfa?q=1',
    button: 'Run',
    modes: ['Encode', 'Decode']
  },
  'gzip-text': {
    label: 'Text',
    example: 'Hello again, hello again!',
    button: 'Run',
    modes: ['Compress', 'Decompress'],
    note: 'Restored text is limited to one million bytes.'
  },
  'utf8-info': { label: 'Text', example: 'café 🚀', button: 'Run' },
  'percent-bytes': {
    label: 'Hex bytes or escapes',
    example: '00 2f 80 ff',
    button: 'Run',
    modes: ['Encode', 'Decode']
  },
  'data-uri-info': { label: 'Data URL', example: 'data:text/plain;base64,SGVsbG8=', button: 'Run' },
  'base64-clean': {
    label: 'Base64',
    example: 'SGVsbG8gd29ybGQ=',
    button: 'Run',
    other: 'Line length',
    second: '76'
  },
  'decimal-entities': {
    label: 'Text',
    example: '<strong>Çay</strong>',
    button: 'Run',
    modes: ['Decimal', 'Hexadecimal']
  },
  uuid7: {
    label: 'How many?',
    example: '5',
    button: 'Run',
    note: 'Uses a random suffix. IDs in the same millisecond can sort in any order.'
  },
  'mac-address': { label: 'How many?', example: '6', button: 'Run', modes: ['Colon', 'Hyphen'] },
  'sample-emails': { label: 'How many?', example: '20', button: 'Run' },
  'sample-ip': { label: 'How many?', example: '10', button: 'Run' },
  'sample-csv': { label: 'Rows', example: '20', button: 'Run' },
  'sample-ndjson': { label: 'Records', example: '10', button: 'Run' },
  dice: { label: 'Dice notation', example: '3d6', button: 'Run' },
  'random-pick': {
    label: 'One choice per line',
    example: 'Mango\nApple\nPear\nCherry',
    button: 'Run',
    other: 'Number of picks',
    second: '2'
  },
  teams: {
    label: 'Names',
    example: 'Ada\nLin\nGrace\nNikola\nJoe',
    button: 'Run',
    other: 'Number of groups',
    second: '2'
  },
  'git-branch': {
    label: 'Issue title',
    example: '123 Add an offline search box',
    button: 'Run',
    modes: ['feature', 'fix', 'docs', 'chore', 'refactor']
  },
  'git-commit': {
    label: 'Subject',
    example: 'add keyboard shortcuts',
    button: 'Run',
    other: 'Scope',
    second: 'tools',
    modes: ['feat', 'fix', 'docs', 'test', 'refactor', 'chore']
  },
  changelog: {
    label: 'Subjects, one per line',
    example: 'feat(ui): add a toolbar\nfix: retain focus\ndocs: update guide',
    button: 'Run'
  },
  sitemap: {
    label: 'One HTTP(S) URL per line',
    example: 'https://example.com/\nhttps://example.com/docs',
    button: 'Run'
  },
  robots: {
    label: 'Disallowed paths',
    example: '/drafts/\n/preview/',
    button: 'Run',
    other: 'Sitemap URL',
    second: 'https://example.com/sitemap.xml'
  },
  'web-manifest': {
    label: 'Application name',
    example: 'Example Notebook',
    button: 'Run',
    other: 'Start URL',
    second: '/notes/',
    modes: ['standalone', 'fullscreen', 'minimal-ui', 'browser']
  },
  'open-graph': {
    label: 'Title, description, page and image on separate lines',
    example:
      'Example Notebook\nAn offline notebook\nhttps://example.com/\nhttps://example.com/cover.png',
    button: 'Run'
  },
  canonical: { label: 'One URL per line', example: 'https://example.com/docs', button: 'Run' },
  hreflang: {
    label: 'Language and URL per line',
    example: 'en https://example.com/en\ntr https://example.com/tr',
    button: 'Run'
  },
  utm: {
    label: 'Destination',
    example: 'https://example.com/new',
    button: 'Run',
    other: 'Source, medium, campaign on separate lines',
    second: 'weekly\nnewsletter\nlaunch'
  },
  srcset: {
    label: 'URL with {w}',
    example: 'https://example.com/cover-{w}.jpg',
    button: 'Run',
    other: 'Pixel widths',
    second: '320 640 1280'
  },
  preload: {
    label: 'One resource URL per line',
    example: 'https://example.com/fonts/inter.woff2',
    button: 'Run',
    modes: ['font', 'style', 'script', 'image', 'fetch']
  },
  'url-list': {
    label: 'URLs per line',
    example: 'https://example.com\nhttps://EXAMPLE.com/\nhttps://example.com/about',
    button: 'Run',
    modes: ['Preserve fragments', 'Drop fragments']
  },
  ipv6: {
    label: 'One IPv6 address per line',
    example: '2001:0db8::2:1',
    button: 'Run',
    modes: ['Compressed', 'Expanded']
  },
  'link-list': {
    label: 'Title and URL per line',
    example: 'Docs https://example.com/docs\nAbout https://example.com/about',
    button: 'Run',
    modes: ['HTML', 'Markdown']
  },
  'favicon-pack': {
    label: 'Application name',
    example: 'CSBuddy',
    button: 'Generate ZIP',
    engine: 'favicon'
  },
  'file-sql': {
    label: 'Query for t1, t2, … in file order',
    example: 'SELECT t1.name, t2.score FROM t1 JOIN t2 USING (id)',
    button: 'Run',
    engine: 'duck',
    file: 'data'
  },
  'column-profile': {
    label: 'Table to profile',
    example: 't1',
    button: 'Run',
    engine: 'duck',
    file: 'data'
  },
  'query-export': {
    label: 'Query for t1, t2, …',
    example: 'SELECT * FROM t2 WHERE score >= 70',
    button: 'Run',
    engine: 'duck',
    file: 'data',
    other: '',
    second: '',
    modes: ['CSV', 'JSON', 'Parquet']
  },
  'syntax-tree': {
    label: 'Source',
    example: 'function square(n) { return n * n }',
    button: 'Run',
    engine: 'syntax',
    file: '',
    other: '',
    second: '',
    modes: [
      'JavaScript',
      'Python',
      'TypeScript',
      'TSX',
      'Go',
      'Rust',
      'Java',
      'C++',
      'C#',
      'PHP',
      'Ruby',
      'Bash',
      'PowerShell',
      'CSS',
      'INI',
      'Regex'
    ]
  },
  'syntax-query': {
    label: 'Source',
    example: 'const total = sum([2, 4]); console.log(total)',
    button: 'Run',
    engine: 'syntax',
    file: '',
    other: 'Tree-sitter query',
    second: '(call_expression) @call',
    modes: [
      'JavaScript',
      'Python',
      'TypeScript',
      'TSX',
      'Go',
      'Rust',
      'Java',
      'C++',
      'C#',
      'PHP',
      'Ruby',
      'Bash',
      'PowerShell',
      'CSS',
      'INI',
      'Regex'
    ]
  },
  'syntax-errors': {
    label: 'Source',
    example: 'const x = ;',
    button: 'Run',
    engine: 'syntax',
    file: '',
    other: '',
    second: '',
    modes: [
      'JavaScript',
      'Python',
      'TypeScript',
      'TSX',
      'Go',
      'Rust',
      'Java',
      'C++',
      'C#',
      'PHP',
      'Ruby',
      'Bash',
      'PowerShell',
      'CSS',
      'INI',
      'Regex'
    ]
  },
  dot: {
    label: 'Graphviz source',
    example: 'digraph G { rankdir=LR; A -> B; A -> C; C -> D; }',
    button: 'Run',
    engine: 'graph',
    file: ''
  },
  dependencies: {
    label: 'One module and its dependencies per line',
    example: 'app: data ui\nui: shared\ndata: shared\nshared: app',
    button: 'Run',
    engine: 'graph',
    file: ''
  },
  traversal: {
    label: 'One directed edge per line',
    example: 'A B\nA C\nB D\nB E\nC F\nF A',
    button: 'Run',
    engine: 'graph',
    file: '',
    other: 'Starting vertex',
    second: 'A',
    modes: ['BFS', 'DFS']
  },
  'qr-read': {
    label: 'Sample payload for the example',
    example: 'https://csbuddy.dev/tools',
    button: 'Run',
    engine: 'barcode',
    file: 'image'
  },
  'data-matrix': {
    label: 'Sample payload for the example',
    example: 'ORDER-2084',
    button: 'Run',
    engine: 'barcode',
    file: 'image'
  },
  barcode: {
    label: 'Sample payload for the example',
    example: 'CSBUDDY123',
    button: 'Run',
    engine: 'barcode',
    file: 'image'
  },
  avif: {
    label: 'Quality from 1 to 100',
    example: '72',
    button: 'Run',
    engine: 'codecs',
    file: 'image'
  },
  'png-optimize': {
    label: 'Optimization level from 1 to 4',
    example: '2',
    button: 'Run',
    engine: 'codecs',
    file: 'image'
  },
  'image-compare': {
    label: 'Quality from 1 to 100',
    example: '75',
    button: 'Run',
    engine: 'codecs',
    file: 'image'
  },
  sqlite: {
    label: 'Table name or blank to list tables',
    example: 'courses',
    button: 'Run',
    engine: 'sqlite',
    file: 'db'
  },
  'sqlite-schema': {
    label: 'Name contains or blank for all',
    example: 'course',
    button: 'Run',
    engine: 'sqlite',
    file: 'db'
  },
  'sqlite-plan': {
    label: 'SELECT query',
    example: "SELECT * FROM courses WHERE topic = 'Data'",
    button: 'Run',
    engine: 'sqlite',
    file: 'db'
  },
  'ts-js': {
    label: 'TypeScript source',
    example: 'const twice = (n: number): number => n * 2',
    button: 'Run',
    engine: 'transpile',
    file: '',
    other: '',
    second: '',
    modes: ['ES2020', 'ES2017', 'ESNext']
  },
  jsx: {
    label: 'JSX or TSX',
    example: 'const App = () => <strong>Hello</strong>',
    button: 'Run',
    engine: 'transpile',
    file: '',
    other: '',
    second: '',
    modes: ['JSX', 'TSX']
  },
  minify: {
    label: 'JavaScript or CSS',
    example: 'function double(value) { return value * 2; }',
    button: 'Run',
    engine: 'transpile',
    file: '',
    other: '',
    second: '',
    modes: ['JavaScript', 'CSS']
  },
  'wat-wasm': {
    label: 'WebAssembly text',
    example: '(module (func (export "answer") (result i32) i32.const 42))',
    button: 'Run',
    engine: 'wat',
    file: ''
  },
  'wasm-wat': {
    label: 'Base64 module or select a file',
    example: 'AGFzbQEAAAA=',
    button: 'Run',
    engine: 'wat',
    file: 'wasm'
  },
  'wasm-check': {
    label: 'Base64 module or select a file',
    example: 'AGFzbQEAAAA=',
    button: 'Run',
    engine: 'wat',
    file: 'wasm'
  },
  'archive-tree': {
    label: 'Filter by path or leave blank',
    example: 'docs',
    button: 'Run',
    engine: 'archive',
    file: 'archive'
  },
  'archive-extract': {
    label: 'Path within the archive',
    example: 'docs/hello.txt',
    button: 'Run',
    engine: 'archive',
    file: 'archive'
  },
  'archive-size': {
    label: 'Maximum rows',
    example: '20',
    button: 'Run',
    engine: 'archive',
    file: 'archive'
  },
  'media-info': {
    label: 'Track filter',
    example: 'All',
    button: 'Run',
    engine: 'media',
    file: 'media',
    other: '',
    second: '',
    modes: ['All', 'Video', 'Audio']
  },
  'media-codecs': {
    label: 'Report title',
    example: 'Stream summary',
    button: 'Run',
    engine: 'media',
    file: 'media'
  },
  'media-subs': {
    label: 'Language filter or all',
    example: 'All',
    button: 'Run',
    engine: 'media',
    file: 'media'
  },
  zstd: {
    label: 'Text or choose a file',
    example: 'CSBuddy local compression\nCSBuddy local compression',
    button: 'Run',
    engine: 'zstd',
    file: 'any',
    other: 'Compression level 1–15',
    second: '6'
  },
  unzstd: {
    label: 'Output name',
    example: 'example.txt',
    button: 'Run',
    engine: 'zstd',
    file: 'zst'
  },
  'gzip-compare': {
    label: 'Text or choose a file',
    example: 'Data and algorithms. Data and algorithms.',
    button: 'Run',
    engine: 'zstd',
    file: 'any'
  },
  postgres: {
    label: 'SQL against scores(student,topic,points,meta)',
    example: 'SELECT topic, AVG(points) FROM scores GROUP BY topic',
    button: 'Run',
    engine: 'postgres',
    file: ''
  },
  jsonb: {
    label: 'SQL against scores',
    example: "SELECT student, meta->>'city' AS city FROM scores",
    button: 'Run',
    engine: 'postgres',
    file: ''
  },
  'window-sql': {
    label: 'SQL against scores',
    example:
      'SELECT student, topic, points, rank() OVER (PARTITION BY topic ORDER BY points DESC) FROM scores',
    button: 'Run',
    engine: 'postgres',
    file: ''
  },
  'pdf-thumbnails': {
    label: 'Page numbers or range',
    example: '1-2',
    button: 'Run',
    engine: 'pdf',
    file: 'pdf'
  },
  'pdf-png': {
    label: 'Page number',
    example: '1',
    button: 'Run',
    engine: 'pdf',
    file: 'pdf',
    other: 'Scale 0.25–3',
    second: '1.5'
  },
  'pdf-contact': {
    label: 'Page numbers or range',
    example: '1-2',
    button: 'Run',
    engine: 'pdf',
    file: 'pdf',
    other: 'Columns 1–4',
    second: '2'
  },
  ocr: {
    label: 'Example text',
    example: 'HELLO WORLD',
    button: 'Run',
    engine: 'ocr',
    file: 'image',
    other: '',
    second: '',
    modes: ['English', 'Turkish']
  },
  'ocr-region': {
    label: 'Rectangle in pixels, x y width height',
    example: '0 0 600 160',
    button: 'Run',
    engine: 'ocr',
    file: 'image',
    other: '',
    second: '',
    modes: ['English', 'Turkish']
  },
  'pdf-ocr': {
    label: 'Page number',
    example: '1',
    button: 'Run',
    engine: 'ocr',
    file: 'pdf',
    other: '',
    second: '',
    modes: ['English', 'Turkish']
  },
  formula: {
    label: 'Math expression',
    example: 'sum_(i=1)^n i = (n(n+1))/2',
    button: 'Run',
    engine: 'typst',
    file: ''
  },
  typst: {
    label: 'Typst source',
    example: '= Data structures\n\nA *stack* uses last-in, first-out order.\n\n$ T(n) = n log n $',
    button: 'Run',
    engine: 'typst',
    file: ''
  },
  'typst-check': {
    label: 'Typst source',
    example: '= Example\n#unknown-function()',
    button: 'Run',
    engine: 'typst',
    file: ''
  },
  'video-frame': {
    label: 'Timestamp in seconds',
    example: '0.1',
    button: 'Run',
    engine: 'video',
    file: 'video'
  },
  'video-trim': {
    label: 'Start time in seconds',
    example: '0',
    button: 'Run',
    engine: 'video',
    file: 'video',
    other: 'Duration in seconds, up to 15',
    second: '1'
  },
  'video-gif': {
    label: 'Start time in seconds',
    example: '0',
    button: 'Run',
    engine: 'video',
    file: 'video',
    other: 'Duration in seconds, up to 8',
    second: '1'
  }
}
