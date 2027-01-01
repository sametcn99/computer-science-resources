// Kept separate from examples and worker code for Start and command search.
// ID, title, description, category, worker entry, optional search terms.
export const tools = [
  [
    'json',
    'JSON formatter',
    'Format, minify and validate JSON',
    'Data',
    'json',
    'prettify minify validate beautify'
  ],
  [
    'timestamp',
    'Unix timestamp',
    'Convert dates, seconds and milliseconds',
    'Time',
    'timestamp',
    'epoch date time unix milliseconds iso'
  ],
  ['uuid', 'UUID generator', 'Create random version 4 identifiers', 'Create', 'uuid', 'guid v4 id'],
  ['base64', 'Base64', 'Encode and decode UTF-8 text', 'Encoding', 'base64', 'b64 encode decode'],
  [
    'url',
    'URL encoding',
    'Encode and decode a URL component',
    'Web',
    'url',
    'uri percent escape unescape'
  ],
  [
    'jwt',
    'JWT viewer',
    'Inspect a token header and payload',
    'Web',
    'jwt',
    'token decoder payload'
  ],
  ['diff', 'Text diff', 'Compare two texts line by line', 'Text', 'diff', 'compare patch lines'],
  [
    'base',
    'Number bases',
    'Convert integers without losing precision',
    'Numbers',
    'base',
    'binary hex octal decimal integer radix'
  ],
  [
    'cron',
    'Cron preview',
    'Preview upcoming local or UTC runs',
    'Time',
    'cron',
    'schedule crontab utc'
  ],
  [
    'color',
    'CSS colors',
    'Convert HEX, RGB, HSL and alpha',
    'Design',
    'color',
    'css rgb hex hsl alpha'
  ],
  [
    'regex',
    'Regex tester',
    'Match a pattern against sample text',
    'Code',
    'regex',
    'regular expression regexp match'
  ],
  ['json-sort', 'JSON key sorter', 'Order object keys at every level', 'Data', 'records'],
  ['json-flat', 'JSON flattener', 'Map leaf values to JSON Pointer paths', 'Data', 'records'],
  ['json-pointer', 'JSON Pointer', 'Read a nested value using RFC 6901', 'Data', 'records'],
  ['json-merge', 'JSON merge patch', 'Apply an RFC 7396 patch to a document', 'Data', 'records'],
  ['json-types', 'JSON to TypeScript', 'Infer a type from sample data', 'Data', 'records'],
  [
    'json-schema',
    'JSON Schema generator',
    'Infer a draft schema from sample values',
    'Data',
    'records'
  ],
  [
    'json-lines',
    'NDJSON converter',
    'Switch between JSON arrays and JSON Lines',
    'Data',
    'records'
  ],
  [
    'json-string',
    'JSON string escape',
    'Quote text or unescape a JSON string literal',
    'Data',
    'records'
  ],
  ['json-pick', 'JSON column picker', 'Select fields from an array of records', 'Data', 'records'],
  [
    'json-summary',
    'JSON inspector',
    'Count nested keys, arrays and value types',
    'Data',
    'records'
  ],
  [
    'json-query',
    'JSON to query string',
    'Encode flat objects and repeated values',
    'Data',
    'records'
  ],
  ['yaml', 'YAML ↔ JSON', 'Convert a YAML document or JSON value', 'Data', 'formats'],
  ['toml', 'TOML ↔ JSON', 'Translate configuration files both ways', 'Data', 'formats'],
  ['yaml-toml', 'YAML ↔ TOML', 'Convert between configuration formats', 'Data', 'formats'],
  ['yaml-format', 'YAML formatter', 'Validate and reformat a YAML document', 'Data', 'formats'],
  ['toml-format', 'TOML formatter', 'Check TOML syntax and normalize spacing', 'Data', 'formats'],
  ['csv', 'CSV ↔ JSON', 'Convert header rows and arrays of objects', 'Data', 'tables'],
  ['tsv', 'TSV ↔ JSON', 'Convert tab-separated records and JSON', 'Data', 'tables'],
  [
    'csv-delimiter',
    'CSV delimiter',
    'Switch commas to tabs, pipes or semicolons',
    'Data',
    'tables'
  ],
  ['csv-table', 'CSV to Markdown', 'Create a Markdown table with headers', 'Data', 'tables'],
  ['csv-transpose', 'Transpose CSV', 'Swap rows and columns of a CSV file', 'Data', 'tables'],
  ['csv-stats', 'CSV inspector', 'Check row counts, blanks and unique values', 'Data', 'tables'],
  ['csv-column', 'CSV column extractor', 'Select one field by its header name', 'Data', 'tables'],
  ['csv-sort', 'CSV sorter', 'Sort records by the selected column', 'Data', 'tables'],
  ['sql', 'SQL formatter', 'Indent statements and normalize keywords', 'Code', 'sql-format'],
  ['markdown', 'Markdown to HTML', 'Generate HTML source from Markdown', 'Code', 'markup'],
  ['qr', 'QR code generator', 'Turn a short message or link into a QR image', 'Create', 'qr-image'],
  ['case', 'Case converter', 'Switch between naming conventions', 'Text', 'lines'],
  ['slug', 'URL slug', 'Make readable, URL-friendly text', 'Text', 'lines'],
  ['count', 'Text statistics', 'Count words, graphemes, lines and UTF-8 bytes', 'Text', 'lines'],
  ['frequency', 'Word frequency', 'Rank repeated words and show counts', 'Text', 'lines'],
  ['sort', 'Line sorter', 'Order lines alphabetically or naturally', 'Text', 'lines'],
  ['dedupe', 'Duplicate lines', 'Keep unique lines or show repetitions', 'Text', 'lines'],
  [
    'whitespace',
    'Whitespace cleaner',
    'Trim lines, remove empties or collapse spaces',
    'Text',
    'lines'
  ],
  ['reverse', 'Text reverser', 'Reverse characters, words or lines', 'Text', 'lines'],
  ['number-lines', 'Line numbering', 'Add or remove numbered prefixes', 'Text', 'lines'],
  ['wrap-lines', 'Line wrapper', 'Add a prefix and suffix to every line', 'Text', 'lines'],
  [
    'replace',
    'Find and replace',
    'Replace literal text without regular expressions',
    'Text',
    'lines'
  ],
  ['split', 'Split and join', 'Switch between separated text and lines', 'Text', 'lines'],
  ['filter-lines', 'Filter lines', 'Include or exclude matching lines', 'Text', 'lines'],
  ['sets', 'List comparison', 'Find intersections, unions and differences', 'Text', 'lines'],
  ['shuffle', 'Line shuffler', 'Randomize order or choose a single row', 'Text', 'lines'],
  ['indent', 'Indentation', 'Indent, outdent or convert tabs and spaces', 'Text', 'lines'],
  ['truncate', 'Truncate text', 'Shorten long text at character boundaries', 'Text', 'lines'],
  ['wrap', 'Word wrap', 'Reflow text at a target column width', 'Text', 'lines'],
  ['repeat', 'Text repeater', 'Repeat a string with optional separators', 'Text', 'lines'],
  ['normalize', 'Unicode normalization', 'Convert combining and composed forms', 'Text', 'lines'],
  [
    'invisible',
    'Invisible characters',
    'Reveal whitespace and hidden format marks',
    'Text',
    'lines'
  ],
  ['extract', 'Pattern extractor', 'Pull URLs, emails or numbers from text', 'Text', 'lines'],
  ['hex', 'Text ↔ HEX', 'Convert UTF-8 bytes and hexadecimal', 'Encoding', 'codec'],
  ['binary', 'Text ↔ binary', 'Read or write eight-bit UTF-8 bytes', 'Encoding', 'codec'],
  ['decimal', 'Decimal bytes', 'Convert UTF-8 text and decimal byte lists', 'Encoding', 'codec'],
  ['unicode', 'Unicode code points', 'Map characters to U+ notation and back', 'Encoding', 'codec'],
  [
    'unicode-escape',
    'Unicode escapes',
    'Convert text to JavaScript UTF-16 escapes',
    'Encoding',
    'codec'
  ],
  ['base64url', 'Base64URL', 'Convert UTF-8 with URL-safe characters', 'Encoding', 'codec'],
  ['base32', 'Base32', 'Convert UTF-8 using the RFC 4648 alphabet', 'Encoding', 'codec'],
  ['entities', 'HTML entities', 'Escape markup or decode named entities', 'Encoding', 'codec'],
  [
    'morse',
    'Morse code',
    'Convert Latin letters and digits to dots and dashes',
    'Encoding',
    'codec'
  ],
  ['phonetic', 'Phonetic alphabet', 'Spell identifiers with NATO code words', 'Encoding', 'codec'],
  ['data-uri', 'Data URL', 'Wrap UTF-8 text in a Base64 data URI', 'Encoding', 'codec'],
  [
    'digest',
    'SHA checksum',
    'Generate a SHA-2 digest of UTF-8 text',
    'Encoding',
    'codec',
    'hash sha256 sha512 sha384'
  ],
  [
    'url-parts',
    'URL inspector',
    'Read the host, port, path and parameters',
    'Web',
    'browser-tools'
  ],
  [
    'url-clean',
    'Tracking link cleaner',
    'Remove common campaign and click IDs',
    'Web',
    'browser-tools'
  ],
  [
    'params',
    'Query string parser',
    'Decode values and preserve repeated keys',
    'Web',
    'browser-tools'
  ],
  [
    'url-resolve',
    'Relative URL resolver',
    'Resolve a path against a base URL',
    'Web',
    'browser-tools'
  ],
  ['headers', 'HTTP headers to JSON', 'Group repeated headers by name', 'Web', 'browser-tools'],
  ['cookies', 'Cookie parser', 'Inspect sample Cookie header pairs', 'Web', 'browser-tools'],
  [
    'punycode',
    'Domain to ASCII',
    'Convert an internationalized domain to ASCII',
    'Web',
    'browser-tools'
  ],
  [
    'ipv4',
    'IPv4 converter',
    'Convert addresses to integers, binary and hex',
    'Web',
    'browser-tools'
  ],
  [
    'cidr',
    'IPv4 subnet calculator',
    'Read the mask, network and size of a CIDR',
    'Web',
    'browser-tools'
  ],
  [
    'path',
    'Path inspector',
    'Break a file path into directory, stem and suffix',
    'Web',
    'browser-tools'
  ],
  [
    'mailto',
    'Mailto builder',
    'Build an encoded email link without sending',
    'Web',
    'browser-tools'
  ],
  ['regex-escape', 'Regex escape', 'Quote literal text for a pattern', 'Code', 'browser-tools'],
  ['env', 'Environment to JSON', 'Convert simple KEY=value lines to JSON', 'Code', 'browser-tools'],
  [
    'chmod',
    'Unix permissions',
    'Translate octal and symbolic permission bits',
    'Code',
    'browser-tools'
  ],
  [
    'semver',
    'Semantic version inspector',
    'Read version parts, prerelease and build metadata',
    'Code',
    'browser-tools'
  ],
  ['css-units', 'PX ↔ REM', 'Convert CSS sizes using a custom root size', 'Code', 'browser-tools'],
  [
    'aspect',
    'Aspect ratio',
    'Simplify dimensions and calculate a new size',
    'Code',
    'browser-tools'
  ],
  ['contrast', 'Contrast checker', 'Check WCAG text contrast for two colors', 'Design', 'design'],
  ['palette', 'Color palette', 'Build harmonies from a base color', 'Design', 'design'],
  ['shades', 'Tints and shades', 'Create an 11-step tonal scale', 'Design', 'design'],
  ['mix', 'Color mixer', 'Blend two colors in sRGB', 'Design', 'design'],
  [
    'gradient',
    'Gradient maker',
    'Generate CSS gradients from a list of colors',
    'Design',
    'design'
  ],
  [
    'variables',
    'CSS variables',
    'Build numbered custom properties from colors',
    'Design',
    'design'
  ],
  ['shadow', 'Box shadow', 'Build a soft CSS shadow with a custom color', 'Design', 'design'],
  ['border', 'Border radius', 'Preview a rounded rectangle or organic shape', 'Design', 'design'],
  ['zone', 'Time zone converter', 'Show the same instant in IANA time zones', 'Time', 'calendar'],
  ['date-diff', 'Date difference', 'Find elapsed days, hours and seconds', 'Time', 'calendar'],
  ['date-shift', 'Date arithmetic', 'Move an instant forward or backward', 'Time', 'calendar'],
  ['week', 'ISO calendar week', 'Find the week number and Monday–Sunday range', 'Time', 'calendar'],
  ['ordinal', 'Day of year', 'Get the day number and days remaining', 'Time', 'calendar'],
  [
    'duration',
    'Duration parser',
    'Convert clock durations and decimal seconds',
    'Time',
    'calendar'
  ],
  ['http-date', 'HTTP date', 'Convert between ISO and HTTP date formats', 'Time', 'calendar'],
  ['stats', 'Number statistics', 'Find the average, median and spread', 'Numbers', 'maths'],
  [
    'percent',
    'Percentage calculator',
    'Calculate proportions and relative changes',
    'Numbers',
    'maths'
  ],
  ['ratio', 'Ratio simplifier', 'Reduce integer ratios and fractions', 'Numbers', 'maths'],
  ['gcd', 'GCD and LCM', 'Find common factors and multiples', 'Numbers', 'maths'],
  ['roman', 'Roman numerals', 'Convert classical numerals and integers', 'Numbers', 'maths'],
  [
    'float',
    'Floating point inspector',
    'Inspect IEEE 754 bits and actual stored value',
    'Numbers',
    'maths'
  ],
  ['range', 'Number sequence', 'Generate a stepped integer sequence', 'Numbers', 'maths'],
  [
    'round',
    'Decimal rounding',
    'Round, floor or ceil values to fixed decimals',
    'Numbers',
    'maths'
  ],
  ['random', 'Random integers', 'Sample integers inside inclusive bounds', 'Numbers', 'maths'],
  ['matrix', 'Matrix calculator', 'Transpose or multiply numeric matrices', 'Numbers', 'maths'],
  ['lorem', 'Placeholder text', 'Generate sample paragraphs for layouts', 'Create', 'generators'],
  ['ulid', 'ULID generator', 'Create time-prefixed sortable identifiers', 'Create', 'generators'],
  ['ids', 'Random ID generator', 'Make short, URL-friendly identifiers', 'Create', 'generators'],
  [
    'uuid-info',
    'UUID inspector',
    'Read the version, variant and compact form',
    'Create',
    'generators'
  ],
  [
    'mock',
    'Sample JSON generator',
    'Create repeatable test records for a UI',
    'Create',
    'generators'
  ],
  [
    'gitignore',
    'Gitignore builder',
    'Combine file exclusions for common stacks',
    'Create',
    'generators'
  ],
  ['readme', 'README starter', 'Draft Markdown for a new repository', 'Create', 'generators'],
  ['bytes', 'Data size', 'Convert bytes, bits and binary prefixes', 'Units', 'units'],
  ['bandwidth', 'Data rate', 'Convert network and transfer speeds', 'Units', 'units'],
  ['time-units', 'Time units', 'Compare nanoseconds through weeks', 'Units', 'units'],
  ['frequency-hz', 'Frequency', 'Convert cycles per second and RPM', 'Units', 'units'],
  ['angle', 'Angles', 'Switch degrees, radians, turns and gradians', 'Units', 'units'],
  ['length', 'Length', 'Convert metric and imperial distances', 'Units', 'units'],
  ['mass', 'Mass', 'Convert grams, pounds and metric tonnes', 'Units', 'units'],
  ['speed', 'Speed', 'Compare road, wind and SI speed units', 'Units', 'units'],
  ['area', 'Area', 'Convert common area measurements', 'Units', 'units'],
  ['volume', 'Volume', 'Convert litres, cubic metres and US measures', 'Units', 'units'],
  ['pressure', 'Pressure', 'Convert pressure units', 'Units', 'units'],
  ['energy', 'Energy', 'Convert joules, watt-hours and calories', 'Units', 'units'],
  ['power', 'Power', 'Convert watts and mechanical horsepower', 'Units', 'units'],
  ['temperature', 'Temperature', 'Switch Celsius, Fahrenheit and Kelvin', 'Units', 'units']
] as const
export type Tool = (typeof tools)[number][0]
export type Category = (typeof tools)[number][3]
export const toolIds = tools.map(([id]) => id)
export const workerIds = [...new Set(tools.map((t) => t[4]))]
export const isTool = (id: string): id is Tool => tools.some(([key]) => key === id)
export const aliases = Object.fromEntries(
  tools.map(([id, , , category, , keywords]) => [id, [id, category, keywords].join(' ')])
) as Record<Tool, string>
export function workerFor(id: Tool) {
  return tools.find((t) => t[0] === id)![4]
}
