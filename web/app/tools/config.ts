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
  temperature: { label: 'Value', example: '20', button: 'Convert', modes: ['°C', '°F', 'K'] }
}
