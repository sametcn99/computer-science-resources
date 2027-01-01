// Kept separate from examples and worker code for Start and command search.
// ID, title, description, category, worker entry, optional search terms.
import { extraTools } from './extra-registry'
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
    'Preview scheduled runs in local, UTC or named time zones',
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
  ['temperature', 'Temperature', 'Switch Celsius, Fahrenheit and Kelvin', 'Units', 'units'],
  [
    'javascript',
    'JavaScript formatter',
    'Format JavaScript and JSX without executing code',
    'Code',
    'pretty'
  ],
  [
    'typescript',
    'TypeScript formatter',
    'Format TypeScript and TSX with Prettier',
    'Code',
    'pretty'
  ],
  ['html-format', 'HTML formatter', 'Reindent HTML elements and attributes', 'Code', 'pretty'],
  ['css-format', 'CSS formatter', 'Organize CSS rules and declarations', 'Code', 'pretty'],
  ['scss', 'SCSS formatter', 'Format nested SCSS and variables', 'Code', 'pretty'],
  ['less', 'Less formatter', 'Format Less variables and selectors', 'Code', 'pretty'],
  ['graphql', 'GraphQL formatter', 'Format queries and schema definitions', 'Code', 'pretty'],
  [
    'markdown-format',
    'Markdown formatter',
    'Align tables and clean up Markdown layout',
    'Code',
    'pretty'
  ],
  ['vue', 'Vue formatter', 'Format Vue templates and component files', 'Code', 'pretty'],
  ['angular', 'Angular formatter', 'Format Angular HTML templates', 'Code', 'pretty'],
  ['jsonc', 'JSON with comments', 'Reformat JSONC while keeping comments', 'Code', 'pretty'],
  ['json5', 'JSON5 formatter', 'Format relaxed object notation', 'Code', 'pretty'],
  ['glimmer', 'Glimmer formatter', 'Format Handlebars and Ember templates', 'Code', 'pretty'],
  ['flow', 'Flow formatter', 'Format JavaScript with Flow annotations', 'Code', 'pretty'],
  [
    'json-repair',
    'JSON repair',
    'Repair common syntax mistakes and show proposed JSON',
    'Data',
    'documents'
  ],
  [
    'json-diff',
    'JSON diff',
    'Build JSON Patch operations to transform A into B',
    'Data',
    'documents'
  ],
  [
    'json-key-case',
    'JSON key case',
    'Rename keys recursively and detect collisions',
    'Data',
    'documents'
  ],
  ['json-paths', 'JSON path finder', 'List leaf paths with types and values', 'Data', 'documents'],
  [
    'json-clean',
    'JSON cleaner',
    'Remove nulls or empty values from nested records',
    'Data',
    'documents'
  ],
  [
    'json-invert',
    'Invert JSON object',
    'Swap unique string values with their keys',
    'Data',
    'documents'
  ],
  ['json-group', 'Group JSON records', 'Bucket array elements by a field', 'Data', 'documents'],
  [
    'json-filter',
    'Filter JSON records',
    'Keep records matching a JSON field value',
    'Data',
    'documents'
  ],
  [
    'json-order',
    'Sort JSON records',
    'Sort by one or more numeric or string fields',
    'Data',
    'documents'
  ],
  [
    'json-unique',
    'Unique JSON entries',
    'Remove structurally equal array elements',
    'Data',
    'documents'
  ],
  ['json-index', 'Index JSON records', 'Key objects by a unique identifier', 'Data', 'documents'],
  [
    'json-transpose',
    'JSON rows ↔ columns',
    'Transpose same-shape objects into column arrays',
    'Data',
    'documents'
  ],
  [
    'json-fields',
    'JSON field report',
    'Profile fields, missing values and types in records',
    'Data',
    'documents'
  ],
  ['json-chunks', 'Chunk JSON arrays', 'Split arrays into fixed-size batches', 'Data', 'documents'],
  [
    'json-array-lines',
    'JSON strings ↔ lines',
    'Convert a string array to plain lines and back',
    'Data',
    'documents'
  ],
  [
    'json-rename',
    'Rename JSON fields',
    'Rename keys from a map without overwriting siblings',
    'Data',
    'documents'
  ],
  [
    'json-reverse',
    'Reverse JSON arrays',
    'Reverse a top-level array or every nested array',
    'Data',
    'documents'
  ],
  [
    'json-pluck',
    'Extract JSON values',
    'Collect every value under a matching nested key',
    'Data',
    'documents'
  ],
  [
    'json-enum',
    'JSON value counts',
    'Count occurrences of distinct array values',
    'Data',
    'documents'
  ],
  [
    'json-entries',
    'JSON object ↔ entries',
    'Switch between an object and key-value pairs',
    'Data',
    'documents'
  ],
  ['csv-filter', 'CSV filter', 'Keep or exclude rows matching one column', 'Data', 'sheet'],
  ['csv-select', 'CSV column picker', 'Keep, reorder or drop named columns', 'Data', 'sheet'],
  [
    'csv-dedupe',
    'CSV duplicate remover',
    'Keep the first row for each distinct field or record',
    'Data',
    'sheet'
  ],
  ['csv-frequency', 'CSV value counts', 'Count occurrences by column', 'Data', 'sheet'],
  [
    'csv-aggregate',
    'CSV group totals',
    'Count records and aggregate a numeric field',
    'Data',
    'sheet'
  ],
  ['csv-number', 'CSV row numbers', 'Insert a sequential record ID', 'Data', 'sheet'],
  ['csv-slice', 'CSV row range', 'Select rows with inclusive one-based positions', 'Data', 'sheet'],
  ['csv-merge', 'Stack CSV tables', 'Append rows and align reordered headers', 'Data', 'sheet'],
  [
    'csv-join',
    'Join CSV files',
    'Join on a named key with unique right-side values',
    'Data',
    'sheet'
  ],
  ['csv-trim', 'Trim CSV cells', 'Remove outer whitespace inside quoted fields', 'Data', 'sheet'],
  ['csv-quotes', 'CSV quoting', 'Apply consistent quoting and line endings', 'Data', 'sheet'],
  [
    'csv-check',
    'CSV validator',
    'Verify row widths, quotes and unique column names',
    'Data',
    'sheet'
  ],
  ['csv-html', 'CSV to HTML table', 'Build escaped HTML table markup', 'Data', 'sheet'],
  ['csv-xml', 'CSV to XML', 'Export rows as named XML fields', 'Data', 'sheet'],
  ['csv-sql', 'CSV to SQL', 'Build SQLite INSERT statements with quoted text', 'Data', 'sheet'],
  ['csv-ndjson', 'CSV to NDJSON', 'Make a JSON object per record', 'Data', 'sheet'],
  ['csv-text', 'CSV to aligned text', 'Print a padded plain-text table', 'Data', 'sheet'],
  [
    'csv-formula',
    'Spreadsheet formula guard',
    'Prefix likely formula cells before spreadsheet import',
    'Data',
    'sheet'
  ],
  [
    'csv-redact',
    'Mask CSV columns',
    'Replace sensitive fields with a fixed placeholder',
    'Data',
    'sheet'
  ],
  ['csv-clean', 'Empty CSV columns', 'Remove columns empty across every record', 'Data', 'sheet'],
  [
    'csv-grid',
    'CSV to JSON matrix',
    'Export every cell as a string including headers',
    'Data',
    'sheet'
  ],
  [
    'csv-melt',
    'CSV wide to long',
    'Turn measurement columns into name and value pairs',
    'Data',
    'sheet'
  ],
  [
    'char-frequency',
    'Character frequency',
    'Count visible characters and emoji as graphemes',
    'Text',
    'words'
  ],
  ['ngrams', 'N-gram counter', 'Count repeated word phrases', 'Text', 'words'],
  ['reading-time', 'Reading time', 'Estimate duration for a chosen word rate', 'Text', 'words'],
  [
    'sentence-list',
    'Sentence splitter',
    'Separate sentences using Unicode segmentation',
    'Text',
    'words'
  ],
  ['word-list', 'Word tokenizer', 'Extract word boundaries across scripts', 'Text', 'words'],
  ['longest', 'Word length sorter', 'Rank terms by grapheme count', 'Text', 'words'],
  [
    'text-chunks',
    'Text chunks',
    'Split at grapheme boundaries without cutting emoji',
    'Text',
    'words'
  ],
  ['pad', 'Text padding', 'Align each line to a fixed character width', 'Text', 'words'],
  ['align', 'Column aligner', 'Line up tab or space separated fields', 'Text', 'words'],
  ['text-border', 'Text box', 'Draw a border around a multiline block', 'Text', 'words'],
  [
    'numeronym',
    'Numeronym maker',
    'Shorten words like internationalization to i18n',
    'Text',
    'words'
  ],
  ['initials', 'Initials and acronyms', 'Form initials from names or phrases', 'Text', 'words'],
  ['diacritics', 'Remove accents', 'Strip combining marks from decomposed text', 'Text', 'words'],
  [
    'zalgo-clean',
    'Repeated mark cleaner',
    'Remove excessive combining characters',
    'Text',
    'words'
  ],
  [
    'line-endings',
    'Line ending converter',
    'Normalize line breaks for different platforms',
    'Text',
    'words'
  ],
  [
    'line-stats',
    'Line length report',
    'Measure each line by characters and UTF-8 bytes',
    'Text',
    'words'
  ],
  [
    'paragraphs',
    'Paragraph unwrapper',
    'Join soft line breaks while preserving paragraphs',
    'Text',
    'words'
  ],
  [
    'line-range',
    'Line range picker',
    'Keep or exclude an inclusive range of lines',
    'Text',
    'words'
  ],
  [
    'line-sample',
    'Every nth line',
    'Select lines at a fixed step from a starting row',
    'Text',
    'words'
  ],
  ['line-zip', 'Interleave lists', 'Alternate rows or pair matching lines', 'Text', 'words'],
  [
    'line-counts',
    'Count duplicate lines',
    'Count matching lines and rank by frequency',
    'Text',
    'words'
  ],
  ['line-move', 'Rotate lines', 'Move lines cyclically up or down', 'Text', 'words'],
  ['prefix', 'Common text finder', 'Find the shared prefix or suffix of lines', 'Text', 'words'],
  [
    'cartesian',
    'List combinations',
    'Match each first-list item with every second-list item',
    'Text',
    'words'
  ],
  ['text-mask', 'Text masking', 'Hide all but the first or last few graphemes', 'Text', 'words'],
  [
    'tabs',
    'Tabs and spaces',
    'Convert leading indentation between tabs and spaces',
    'Text',
    'words'
  ],
  ['natural-sort', 'Natural version sort', 'Order filenames by embedded numbers', 'Text', 'words'],
  [
    'emoji',
    'Emoji extractor',
    'Collect emoji including combined flags and skin tones',
    'Text',
    'words'
  ],
  [
    'string-distance',
    'Edit distance',
    'Count insertions, deletions and substitutions',
    'Text',
    'words'
  ],
  [
    'palindrome',
    'Palindrome checker',
    'Compare normalized letters and numbers in either direction',
    'Text',
    'words'
  ],
  ['anagram', 'Anagram checker', 'Compare letter and digit frequencies', 'Text', 'words'],
  ['text-histogram', 'Word histogram', 'Draw a text chart of common terms', 'Text', 'words'],
  ['word-sort', 'Alphabetize words', 'Sort tokens by locale within each line', 'Text', 'words'],
  ['text-grep', 'Find line numbers', 'Print line numbers and matching text', 'Text', 'words'],
  [
    'text-strip',
    'Character filter',
    'Keep only letters, numbers or ASCII characters',
    'Text',
    'words'
  ],
  ['image-convert', 'Image converter', 'Convert between PNG, JPEG and WebP', 'Images', 'pictures'],
  [
    'image-resize',
    'Resize image',
    'Scale to an exact width while preserving proportions',
    'Images',
    'pictures'
  ],
  [
    'image-crop',
    'Center crop',
    'Crop to a square, portrait or widescreen ratio',
    'Images',
    'pictures'
  ],
  [
    'image-rotate',
    'Rotate image',
    'Rotate a picture by a quarter or half turn',
    'Images',
    'pictures'
  ],
  ['image-flip', 'Flip image', 'Mirror vertically or horizontally', 'Images', 'pictures'],
  ['image-grayscale', 'Grayscale image', 'Convert colors to shades of gray', 'Images', 'pictures'],
  [
    'image-invert',
    'Invert image',
    'Make a color negative without changing alpha',
    'Images',
    'pictures'
  ],
  [
    'image-compress',
    'Image compression',
    'Adjust quality and compare output sizes',
    'Images',
    'pictures'
  ],
  [
    'image-colors',
    'Image palette',
    'Find frequent colors in a downscaled sample',
    'Images',
    'pictures'
  ],
  [
    'image-data',
    'Image dimensions',
    'Inspect pixel dimensions, type and aspect ratio',
    'Images',
    'pictures'
  ],
  ['image-opacity', 'Image opacity', 'Adjust transparency and export a PNG', 'Images', 'pictures'],
  [
    'image-pixelate',
    'Pixel art effect',
    'Resample with blocky nearest-neighbor scaling',
    'Images',
    'pictures'
  ],
  ['image-tint', 'Duotone image', 'Map luminance to a custom color pair', 'Images', 'pictures'],
  [
    'image-threshold',
    'Image threshold',
    'Create a black and white mask from luminance',
    'Images',
    'pictures'
  ],
  [
    'image-background',
    'Flatten transparency',
    'Composite onto a solid background',
    'Images',
    'pictures'
  ],
  [
    'image-avatar',
    'Circular avatar',
    'Make a centered circular PNG with transparent corners',
    'Images',
    'pictures'
  ],
  [
    'image-favicon',
    'App icon resizer',
    'Fit artwork inside a square PNG favicon or app icon',
    'Images',
    'pictures'
  ],
  [
    'image-ascii',
    'Image to ASCII',
    'Render a luminance map as monospaced text',
    'Images',
    'pictures'
  ],
  ['image-border', 'Add image border', 'Frame a picture with a solid color', 'Images', 'pictures'],
  [
    'image-histogram',
    'Luminance histogram',
    'Measure pixel distribution across 16 brightness bins',
    'Images',
    'pictures'
  ],
  [
    'image-sepia',
    'Sepia filter',
    'Apply warm sepia tones while retaining transparency',
    'Images',
    'pictures'
  ],
  ['file-hash', 'File checksum', 'Calculate a file digest using Web Crypto', 'Files', 'files'],
  [
    'file-inspect',
    'File inspector',
    'Read byte size, signature and reported type',
    'Files',
    'files'
  ],
  ['file-base64', 'File to Base64', 'Encode raw bytes as standard Base64', 'Files', 'files'],
  [
    'file-dump',
    'Hex dump',
    'Examine file bytes with offsets and an ASCII column',
    'Files',
    'files'
  ],
  [
    'file-strings',
    'Extract file strings',
    'Find printable ASCII runs inside binary data',
    'Files',
    'files'
  ],
  [
    'file-histogram',
    'Byte histogram',
    'Count every byte value in a file or string',
    'Files',
    'files'
  ],
  [
    'file-utf8',
    'UTF-8 validator',
    'Check binary text encoding and byte order marks',
    'Files',
    'files'
  ],
  ['file-crc', 'CRC-32', 'Compute the ZIP compatible CRC-32 checksum', 'Files', 'files'],
  ['file-adler', 'Adler-32', 'Calculate a zlib style data checksum', 'Files', 'files'],
  [
    'file-lines',
    'Newline inspector',
    'Count CR, LF and CRLF endings in file bytes',
    'Files',
    'files'
  ],
  [
    'file-data-url',
    'File to data URL',
    'Make a Base64 data URL using the local MIME type',
    'Files',
    'files'
  ],
  ['file-compress', 'Gzip file', 'Compress bytes for a local .gz download', 'Files', 'files'],
  [
    'file-recover',
    'Base64 to file',
    'Decode Base64 or a data URL to a binary download',
    'Files',
    'files'
  ],
  [
    'xml',
    'XML formatter',
    'Indent element-only content or validate an XML document',
    'Data',
    'xml'
  ],
  ['xml-json', 'XML to JSON', 'Preserve names, attributes and ordered text nodes', 'Data', 'xml'],
  ['xml-flat', 'XML path report', 'List element and attribute paths and counts', 'Data', 'xml'],
  ['xml-values', 'XML text values', 'Read the text of matching elements', 'Data', 'xml'],
  ['xml-csv', 'XML rows to CSV', 'Flatten sibling records with simple child fields', 'Data', 'xml'],
  ['json-xml', 'JSON to XML', 'Represent JSON types, keys and array items as XML', 'Data', 'xml'],
  ['xml-escape', 'XML escape', 'Escape text or restore predefined XML entities', 'Data', 'xml'],
  [
    'xml-attributes',
    'XML attributes',
    'Extract named attributes with element names',
    'Data',
    'xml'
  ],
  ['xml-stats', 'XML statistics', 'Count elements, attributes and maximum depth', 'Data', 'xml'],
  ['voltage', 'Voltage', 'Convert V, nV, µV, mV, kV, MV', 'Units', 'units'],
  ['current', 'Electric current', 'Convert A, nA, µA, mA, kA, MA', 'Units', 'units'],
  ['resistance', 'Resistance', 'Convert Ω, nΩ, µΩ, mΩ, kΩ, MΩ', 'Units', 'units'],
  ['capacitance', 'Capacitance', 'Convert µF, nF, pF, mF, F', 'Units', 'units'],
  ['inductance', 'Inductance', 'Convert mH, H, µH, nH, pH', 'Units', 'units'],
  ['conductance', 'Electrical conductance', 'Convert S, nS, µS, mS, kS, MS', 'Units', 'units'],
  ['charge', 'Electric charge', 'Convert C, mC, µC, Ah, mAh, kAh', 'Units', 'units'],
  ['magnetic', 'Magnetic flux density', 'Convert T, mT, µT, nT, G, mG', 'Units', 'units'],
  ['flux', 'Magnetic flux', 'Convert Wb, mWb, µWb, Mx, V·s', 'Units', 'units'],
  ['force', 'Force', 'Convert N, mN, kN, dyn, kgf, lbf, ozf', 'Units', 'units'],
  ['torque', 'Torque', 'Convert N·m, N·cm, N·mm, kN·m, lbf·ft, lbf·in, kgf·m', 'Units', 'units'],
  ['acceleration', 'Acceleration', 'Convert m/s², ft/s², cm/s², km/h/s, g₀', 'Units', 'units'],
  ['density', 'Density', 'Convert kg/m³, g/L, g/cm³, kg/L, lb/ft³', 'Units', 'units'],
  [
    'volume-flow',
    'Volume flow',
    'Convert L/min, m³/s, L/s, m³/h, US gal/min, ft³/min',
    'Units',
    'units'
  ],
  ['mass-flow', 'Mass flow', 'Convert kg/s, g/s, kg/h, t/h, lb/min', 'Units', 'units'],
  ['viscosity', 'Dynamic viscosity', 'Convert Pa·s, mPa·s, P, cP', 'Units', 'units'],
  ['kinematic-viscosity', 'Kinematic viscosity', 'Convert m²/s, mm²/s, St, cSt', 'Units', 'units'],
  ['illumination', 'Illuminance', 'Convert lx, klx, ph, fc', 'Units', 'units'],
  ['typography', 'CSS print dimensions', 'Convert px, pt, pc, in, cm, mm, Q', 'Units', 'units'],
  [
    'pixel-density',
    'Pixel density',
    'Convert ppi, px/cm, px/mm, px/m, dppx (CSS)',
    'Units',
    'units'
  ],
  ['concentration', 'Parts per million', 'Convert ppm, ppb, ppt, %, ‰, ratio', 'Units', 'units'],
  [
    'angular-speed',
    'Angular velocity',
    'Convert rad/s, deg/s, rev/s, rpm, rev/h',
    'Units',
    'units'
  ],
  ['energy-density', 'Energy density', 'Convert J/m³, kJ/m³, Wh/L, kWh/m³, MJ/L', 'Units', 'units'],
  [
    'heat-capacity',
    'Specific heat',
    'Convert J/(kg·K), kJ/(kg·K), J/(g·K), cal/(g·K)',
    'Units',
    'units'
  ],
  ['temperature-step', 'Temperature differences', 'Convert Δ°C, Δ°F, ΔK, Δ°R', 'Units', 'units'],
  ['momentum', 'Linear momentum', 'Convert kg·m/s, g·cm/s, N·s, lb·ft/s', 'Units', 'units'],
  [
    'fuel-rate',
    'Fuel consumption',
    'Convert L/100 km, L/km, US gal/100 mi, UK gal/100 mi',
    'Units',
    'units'
  ],
  [
    'html-text',
    'HTML to text',
    'Extract readable lines without scripts or styles',
    'Web',
    'webpage'
  ],
  ['html-links', 'HTML link extractor', 'Collect anchor labels and destinations', 'Web', 'webpage'],
  [
    'html-images',
    'Image alt audit',
    'List image sources and missing alt attributes',
    'Web',
    'webpage'
  ],
  [
    'html-outline',
    'Heading outline',
    'Inspect document headings and skipped levels',
    'Web',
    'webpage'
  ],
  ['html-meta', 'Metadata inspector', 'Read title, meta and canonical elements', 'Web', 'webpage'],
  [
    'html-ids',
    'Duplicate ID checker',
    'Find repeated HTML IDs and missing fragment targets',
    'Web',
    'webpage'
  ],
  ['html-css', 'HTML class inventory', 'Count CSS classes in a fragment', 'Web', 'webpage'],
  ['html-table', 'HTML table to CSV', 'Read the first table with simple cells', 'Web', 'webpage'],
  [
    'html-data',
    'Structured data extractor',
    'Read embedded JSON-LD blocks without running scripts',
    'Web',
    'webpage'
  ],
  ['html-comments', 'Comment extractor', 'Read comments from HTML source', 'Web', 'webpage'],
  [
    'html-toc',
    'HTML contents list',
    'Build a list of anchors for headings with IDs',
    'Web',
    'webpage'
  ],
  [
    'html-list',
    'Text to HTML list',
    'Convert lines into an ordered or unordered list',
    'Web',
    'webpage'
  ],
  [
    'html-paragraphs',
    'Text to HTML paragraphs',
    'Convert paragraph breaks with escaped text',
    'Web',
    'webpage'
  ],
  [
    'md-links',
    'Markdown link index',
    'List links and image references from Markdown',
    'Web',
    'webpage'
  ],
  ['md-toc', 'Markdown contents list', 'Link headings with unique slug anchors', 'Web', 'webpage'],
  [
    'md-checklist',
    'Checklist progress',
    'Count completed tasks and list unfinished items',
    'Web',
    'webpage'
  ],
  [
    'md-table',
    'Markdown table to CSV',
    'Convert a Markdown table to comma-separated records',
    'Web',
    'webpage'
  ],
  [
    'binary-search',
    'Binary search trace',
    'Trace comparisons on a sorted numeric list',
    'Numbers',
    'algorithms'
  ],
  [
    'sort-trace',
    'Sorting visualizer',
    'Show each step of a sorting algorithm',
    'Numbers',
    'algorithms'
  ],
  [
    'stack',
    'Stack simulator',
    'Trace push, pop and peek with a LIFO stack',
    'Numbers',
    'algorithms'
  ],
  ['fifo', 'Queue simulator', 'Follow enqueue, dequeue and peek in order', 'Numbers', 'algorithms'],
  [
    'postfix',
    'Postfix calculator',
    'Evaluate a reverse Polish arithmetic expression',
    'Numbers',
    'algorithms'
  ],
  [
    'base-bytes',
    'Byte order swap',
    'Reverse byte order in fixed-width words',
    'Numbers',
    'algorithms'
  ],
  [
    'bits',
    'Bitwise calculator',
    'Compare unsigned integers using AND, OR and XOR',
    'Numbers',
    'algorithms'
  ],
  [
    'signed-bits',
    'Two’s complement',
    'Convert signed integers to fixed-width bit strings',
    'Numbers',
    'algorithms'
  ],
  [
    'popcount',
    'Bit counter',
    'Count set bits, bit length and trailing zeros',
    'Numbers',
    'algorithms'
  ],
  [
    'gray-code',
    'Gray code',
    'Convert a binary string to reflected Gray code',
    'Numbers',
    'algorithms'
  ],
  [
    'hamming',
    'Hamming distance',
    'Count differing positions in equal-length strings',
    'Numbers',
    'algorithms'
  ],
  [
    'logic',
    'Truth table',
    'Compare two-input logic gates or evaluate one pair',
    'Numbers',
    'algorithms'
  ],
  [
    'rle',
    'Run-length encoding',
    'Compress repeated characters into JSON runs',
    'Numbers',
    'algorithms'
  ],
  [
    'fibonacci',
    'Fibonacci sequence',
    'Generate the first N terms with exact integers',
    'Numbers',
    'algorithms'
  ],
  ['factorial', 'Factorial', 'Calculate exact factorials up to 5,000', 'Numbers', 'algorithms'],
  [
    'combinations',
    'Combinations and permutations',
    'Calculate n choose k and ordered selections',
    'Numbers',
    'algorithms'
  ],
  [
    'pascal',
    'Pascal’s triangle',
    'Print exact binomial coefficients by row',
    'Numbers',
    'algorithms'
  ],
  [
    'fraction',
    'Fraction calculator',
    'Add, subtract, multiply and divide rational numbers',
    'Numbers',
    'algorithms'
  ],
  [
    'quadratic',
    'Quadratic roots',
    'Find real or complex roots of ax² + bx + c',
    'Numbers',
    'algorithms'
  ],
  [
    'interpolation',
    'Linear interpolation',
    'Map a point between two numeric ranges',
    'Numbers',
    'algorithms'
  ],
  [
    'vectors',
    'Vector calculator',
    'Calculate dot product, distance, norms and angle',
    'Numbers',
    'algorithms'
  ],
  [
    'linear-regression',
    'Linear regression',
    'Fit a least-squares line and report R squared',
    'Numbers',
    'algorithms'
  ],
  [
    'percentiles',
    'Percentiles',
    'Find interpolated quantiles of a sample',
    'Numbers',
    'algorithms'
  ],
  [
    'moving-average',
    'Moving average',
    'Smooth a numeric series with a sliding window',
    'Numbers',
    'algorithms'
  ],
  [
    'weighted-mean',
    'Weighted mean',
    'Combine values with nonnegative weights',
    'Numbers',
    'algorithms'
  ],
  [
    'cumulative',
    'Running totals',
    'Calculate cumulative sums and differences',
    'Numbers',
    'algorithms'
  ],
  [
    'scientific',
    'Scientific notation',
    'Display engineering and exponential notation',
    'Numbers',
    'algorithms'
  ],
  [
    'transfer-time',
    'Download time',
    'Estimate ideal transfer time from data size and speed',
    'Numbers',
    'algorithms'
  ],
  [
    'frame-time',
    'Frame rate and time',
    'Convert FPS to milliseconds per frame',
    'Numbers',
    'algorithms'
  ],
  [
    'storage-estimate',
    'Media size estimate',
    'Estimate file size from bitrate and duration',
    'Numbers',
    'algorithms'
  ],
  [
    'pixel-size',
    'Raw image size',
    'Estimate memory for uncompressed pixels',
    'Numbers',
    'algorithms'
  ],
  ['ohm', 'Ohm’s law', 'Find current and power for an ideal resistor', 'Numbers', 'algorithms'],
  [
    'rate-limit',
    'Throughput budget',
    'Convert a quota into average rates and spacing',
    'Numbers',
    'algorithms'
  ],
  ['amdahl', 'Amdahl’s law', 'Estimate speedup for a parallel workload', 'Numbers', 'algorithms'],
  [
    'cache-math',
    'Cache access time',
    'Compute average access time and miss rate',
    'Numbers',
    'algorithms'
  ],
  [
    'availability',
    'Uptime calculator',
    'Convert availability targets to downtime budgets',
    'Numbers',
    'algorithms'
  ],
  [
    'hsv',
    'HSV color converter',
    'Convert HEX colors to hue, saturation and value',
    'Design',
    'styles'
  ],
  [
    'cmyk',
    'CMYK color converter',
    'Approximate CMYK using device-independent arithmetic',
    'Design',
    'styles'
  ],
  ['color-invert', 'Invert color', 'Find the inverse of an sRGB HEX color', 'Design', 'styles'],
  ['color-gray', 'Color to grayscale', 'Convert a color to a perceptual gray', 'Design', 'styles'],
  ['color-opacity', 'Alpha color scale', 'Build a 0–100% opacity ramp', 'Design', 'styles'],
  ['color-ramp', 'Color steps', 'Interpolate between two HEX colors', 'Design', 'styles'],
  [
    'color-extract',
    'Extract HEX colors',
    'Find distinct HEX colors in stylesheets',
    'Design',
    'styles'
  ],
  [
    'readable',
    'Black or white text',
    'Pick a high-contrast foreground for each color',
    'Design',
    'styles'
  ],
  [
    'luminance',
    'Relative luminance',
    'Calculate linearized sRGB relative brightness',
    'Design',
    'styles'
  ],
  [
    'composite',
    'Alpha compositing',
    'Flatten a translucent foreground onto a solid color',
    'Design',
    'styles'
  ],
  ['color-random', 'Random colors', 'Create random sRGB HEX swatches', 'Design', 'styles'],
  [
    'fluid-type',
    'Fluid type scale',
    'Generate a CSS clamp across viewport widths',
    'Design',
    'styles'
  ],
  [
    'type-scale',
    'Modular type scale',
    'Generate named CSS font sizes from a ratio',
    'Design',
    'styles'
  ],
  [
    'css-grid',
    'Responsive CSS grid',
    'Build an auto-fitting grid from a minimum width',
    'Design',
    'styles'
  ],
  [
    'css-flex',
    'Flex layout',
    'Generate a wrapping flex container with alignment',
    'Design',
    'styles'
  ],
  [
    'css-columns',
    'Multi-column layout',
    'Generate CSS for columns with a divider',
    'Design',
    'styles'
  ],
  ['css-bezier', 'Cubic Bézier', 'Validate and format a CSS easing curve', 'Design', 'styles'],
  ['css-triangle', 'CSS triangle', 'Build a directional border triangle', 'Design', 'styles'],
  [
    'css-polygon',
    'Polygon clip path',
    'Create a regular polygon in CSS percentages',
    'Design',
    'styles'
  ],
  [
    'css-stripes',
    'Striped background',
    'Generate alternating CSS background bands',
    'Design',
    'styles'
  ],
  ['css-text-shadow', 'Text shadow', 'Generate a hard or soft CSS text shadow', 'Design', 'styles'],
  ['css-focus', 'Focus ring', 'Generate a keyboard focus-visible outline', 'Design', 'styles'],
  [
    'css-button',
    'Button styles',
    'Generate contrasting button and hover styles',
    'Design',
    'styles'
  ],
  [
    'css-spinner',
    'Loading spinner CSS',
    'Generate a spinner with reduced-motion support',
    'Design',
    'styles'
  ],
  [
    'css-sprite',
    'Sprite sheet position',
    'Find background coordinates for an icon index',
    'Design',
    'styles'
  ],
  [
    'css-media',
    'Media query builder',
    'Create min-width and max-width breakpoints',
    'Design',
    'styles'
  ],
  [
    'svg-placeholder',
    'SVG placeholder',
    'Generate editable placeholder markup with dimensions',
    'Design',
    'styles'
  ],
  [
    'business-days',
    'Business days',
    'Count weekdays between dates, excluding the end',
    'Time',
    'clockwork'
  ],
  [
    'workday',
    'Shift by workdays',
    'Move forwards or backwards, skipping weekends',
    'Time',
    'clockwork'
  ],
  ['month-grid', 'Month calendar', 'Print a Monday-first calendar for a date', 'Time', 'clockwork'],
  [
    'leap-year',
    'Leap year',
    'Check a Gregorian year and the length of February',
    'Time',
    'clockwork'
  ],
  [
    'ordinal-date',
    'Ordinal date decoder',
    'Find a date from a year and day number',
    'Time',
    'clockwork'
  ],
  [
    'date-range',
    'Date sequence',
    'Generate inclusive daily or weekly date lists',
    'Time',
    'clockwork'
  ],
  [
    'period',
    'Period boundaries',
    'Find the first and last date of a calendar period',
    'Time',
    'clockwork'
  ],
  [
    'epoch-list',
    'Batch timestamps',
    'Convert a list of Unix timestamps to UTC',
    'Time',
    'clockwork'
  ],
  [
    'excel-date',
    'Spreadsheet dates',
    'Convert Excel 1900 serial days and ISO dates',
    'Time',
    'clockwork'
  ],
  [
    'julian-date',
    'Julian date',
    'Convert UTC instants to astronomical day numbers',
    'Time',
    'clockwork'
  ],
  [
    'decimal-hours',
    'Decimal hours',
    'Convert hours, minutes and seconds to decimal hours',
    'Time',
    'clockwork'
  ],
  ['sum-time', 'Sum durations', 'Total a list of clock durations', 'Time', 'clockwork'],
  [
    'world-clock',
    'Meeting planner',
    'See a UTC meeting time in several time zones',
    'Time',
    'clockwork'
  ],
  [
    'locale-date',
    'Localized date',
    'Preview an instant using a locale and UTC',
    'Time',
    'clockwork'
  ],
  ['chat-time', 'Chat timestamps', 'Generate Discord and Slack time markup', 'Time', 'clockwork'],
  [
    'octal',
    'Octal bytes',
    'Encode UTF-8 in groups of three octal digits',
    'Encoding',
    'bytestrings'
  ],
  [
    'utf16',
    'UTF-16 code units',
    'Inspect surrogate pairs in hexadecimal',
    'Encoding',
    'bytestrings'
  ],
  [
    'ascii-table',
    'ASCII reference',
    'Look up character codes across four bases',
    'Encoding',
    'bytestrings'
  ],
  [
    'byte-swap',
    'Byte order',
    'Reverse bytes in groups of a chosen size',
    'Encoding',
    'bytestrings',
    'endian'
  ],
  [
    'quoted-printable',
    'Quoted-printable',
    'Wrap or decode UTF-8 as MIME transfer text',
    'Encoding',
    'bytestrings'
  ],
  [
    'uri',
    'Whole URI encoding',
    'Escape Unicode while preserving URL separators',
    'Encoding',
    'bytestrings'
  ],
  ['gzip-text', 'Gzip text', 'Compress UTF-8 to Base64 or restore text', 'Encoding', 'bytestrings'],
  [
    'utf8-info',
    'UTF-8 inspector',
    'Show each character’s bytes and code point',
    'Encoding',
    'bytestrings'
  ],
  [
    'percent-bytes',
    'Percent bytes',
    'Convert arbitrary hex bytes to percent escapes',
    'Encoding',
    'bytestrings'
  ],
  [
    'data-uri-info',
    'Data URL inspector',
    'Read the type, encoding and size without rendering',
    'Encoding',
    'bytestrings'
  ],
  [
    'base64-clean',
    'Base64 rewrap',
    'Normalize padding and split lines to fit MIME',
    'Encoding',
    'bytestrings'
  ],
  [
    'decimal-entities',
    'Numeric HTML entities',
    'Encode every character as an HTML character reference',
    'Encoding',
    'bytestrings'
  ],
  [
    'uuid7',
    'UUID v7',
    'Generate identifiers with a millisecond timestamp',
    'Create',
    'samples',
    'uuidv7'
  ],
  [
    'mac-address',
    'MAC addresses',
    'Generate locally administered unicast addresses',
    'Create',
    'samples'
  ],
  [
    'sample-emails',
    'Test email addresses',
    'Create unique mailboxes under example.test',
    'Create',
    'samples'
  ],
  [
    'sample-ip',
    'Documentation IPs',
    'Generate IPv4 examples in the TEST-NET ranges',
    'Create',
    'samples'
  ],
  [
    'sample-csv',
    'CSV fixture',
    'Make a sample table with IDs, emails and flags',
    'Create',
    'samples'
  ],
  [
    'sample-ndjson',
    'NDJSON fixture',
    'Create an event stream for local parser tests',
    'Create',
    'samples'
  ],
  ['dice', 'Dice roller', 'Roll a set of dice and total the results', 'Create', 'samples'],
  [
    'random-pick',
    'Pick without replacement',
    'Draw entries from a list without repeating rows',
    'Create',
    'samples'
  ],
  [
    'teams',
    'Team generator',
    'Distribute a shuffled roster into balanced groups',
    'Create',
    'samples'
  ],
  [
    'git-branch',
    'Branch name',
    'Create a Git branch slug from an issue title',
    'Create',
    'samples'
  ],
  [
    'git-commit',
    'Conventional commit',
    'Format a commit subject with an optional scope',
    'Create',
    'samples'
  ],
  ['changelog', 'Release notes', 'Group conventional commit subjects by type', 'Create', 'samples'],
  ['sitemap', 'XML sitemap', 'Make a sitemap for URLs on the same host', 'Web', 'webfiles'],
  [
    'robots',
    'Robots.txt builder',
    'Set crawl exclusions and an optional sitemap',
    'Web',
    'webfiles'
  ],
  [
    'web-manifest',
    'Web app manifest',
    'Build a JSON manifest with a launch path',
    'Web',
    'webfiles'
  ],
  ['open-graph', 'Open Graph tags', 'Generate social link tags for a webpage', 'Web', 'webfiles'],
  [
    'canonical',
    'Canonical link',
    'Create canonical link tags for a list of pages',
    'Web',
    'webfiles'
  ],
  [
    'hreflang',
    'Language link tags',
    'Create alternate links for translated pages',
    'Web',
    'webfiles'
  ],
  ['utm', 'Campaign URL', 'Add UTM parameters to a link', 'Web', 'webfiles'],
  [
    'srcset',
    'Responsive images',
    'Create a width-based srcset from a URL template',
    'Web',
    'webfiles'
  ],
  [
    'preload',
    'Preload markup',
    'Prepare resource hints for important page assets',
    'Web',
    'webfiles'
  ],
  ['url-list', 'URL deduplicator', 'Normalize and group HTTP links by hostname', 'Web', 'webfiles'],
  ['ipv6', 'IPv6 formatter', 'Validate, expand and compress IPv6 addresses', 'Web', 'webfiles'],
  [
    'link-list',
    'Bookmark list',
    'Convert named links to a list for a page or README',
    'Web',
    'webfiles'
  ],
  [
    'favicon-pack',
    'Favicon generator',
    'Design an icon, preview it at tab size and choose the files for your site or app',
    'Images',
    'lab',
    'favicon package ico png svg apple touch android pwa maskable manifest metadata html zip icon generator emoji'
  ],
  [
    'file-sql',
    'SQL on local files',
    'Join CSV and Parquet tables in memory with DuckDB',
    'Data',
    'lab',
    'duck'
  ],
  [
    'column-profile',
    'Column profiler',
    'See nulls, types and distribution summaries across a file',
    'Data',
    'lab',
    'duck'
  ],
  [
    'query-export',
    'Query export',
    'Save a query result as CSV, JSON or Parquet',
    'Data',
    'lab',
    'duck'
  ],
  [
    'syntax-tree',
    'Syntax tree explorer',
    'Link source ranges to parsed JavaScript or Python nodes',
    'Code',
    'lab',
    'syntax'
  ],
  [
    'syntax-query',
    'Structural code search',
    'Select syntax nodes with a Tree-sitter query',
    'Code',
    'lab',
    'syntax'
  ],
  [
    'syntax-errors',
    'Parse error map',
    'Locate syntax errors and missing tokens in source',
    'Code',
    'lab',
    'syntax'
  ],
  ['dot', 'DOT viewer', 'Render Graphviz DOT as a downloadable SVG', 'Code', 'lab', 'graph'],
  [
    'dependencies',
    'Dependency graph',
    'Visualize module relationships and detect cycles',
    'Code',
    'lab',
    'graph'
  ],
  [
    'traversal',
    'Graph traversal',
    'Play a breadth-first or depth-first search step by step',
    'Code',
    'lab',
    'graph'
  ],
  [
    'qr-read',
    'QR reader',
    'Decode a QR code in a screenshot without opening links',
    'Images',
    'lab',
    'barcode'
  ],
  [
    'data-matrix',
    'Data Matrix reader',
    'Extract Data Matrix text from a picture',
    'Images',
    'lab',
    'barcode'
  ],
  [
    'barcode',
    'Barcode inspector',
    'Identify symbology, data and position in local images',
    'Images',
    'lab',
    'barcode'
  ],
  [
    'avif',
    'AVIF converter',
    'Compress an image to AVIF and inspect the result',
    'Images',
    'lab',
    'codecs'
  ],
  [
    'png-optimize',
    'Lossless PNG optimizer',
    'Optimize PNG pixels with OxiPNG and compare bytes',
    'Images',
    'lab',
    'codecs'
  ],
  [
    'image-compare',
    'Compare image codecs',
    'Compare AVIF, WebP and MozJPEG previews at one quality',
    'Images',
    'lab',
    'codecs'
  ],
  [
    'sqlite',
    'SQLite browser',
    'Explore tables and preview rows in a temporary database copy',
    'Data',
    'lab',
    'sqlite'
  ],
  [
    'sqlite-schema',
    'SQLite schema',
    'Inspect table and index definitions in a local database',
    'Data',
    'lab',
    'sqlite'
  ],
  [
    'sqlite-plan',
    'SQLite query plan',
    'Review SQLite operations and index use for a query',
    'Data',
    'lab',
    'sqlite'
  ],
  [
    'ts-js',
    'TypeScript to JavaScript',
    'Strip type annotations and transform modern syntax with esbuild',
    'Code',
    'lab',
    'transpile'
  ],
  [
    'jsx',
    'JSX transform',
    'Compile JSX or TSX into JavaScript without running it',
    'Code',
    'lab',
    'transpile'
  ],
  [
    'minify',
    'Minify JS and CSS',
    'Reduce source size and measure the difference',
    'Code',
    'lab',
    'transpile'
  ],
  ['wat-wasm', 'WAT to WASM', 'Compile WebAssembly text to a binary module', 'Code', 'lab', 'wat'],
  ['wasm-wat', 'WASM to WAT', 'Disassemble a module into WebAssembly text', 'Code', 'lab', 'wat'],
  [
    'wasm-check',
    'WASM validator',
    'Validate a module and inspect imports and exports without execution',
    'Code',
    'lab',
    'wat'
  ],
  [
    'archive-tree',
    'Archive explorer',
    'List files and folders inside ZIP, TAR and 7z archives',
    'Files',
    'lab',
    'archive'
  ],
  [
    'archive-extract',
    'Selective extraction',
    'Download one entry from an archive by its path',
    'Files',
    'lab',
    'archive'
  ],
  [
    'archive-size',
    'Archive size breakdown',
    'Rank entries by size and show their share of the total',
    'Files',
    'lab',
    'archive'
  ],
  [
    'media-info',
    'Media stream inspector',
    'Inspect audio and video stream properties with MediaInfo',
    'Files',
    'lab',
    'media'
  ],
  [
    'media-codecs',
    'Codec report',
    'Export a compact JSON summary of formats and bitrates',
    'Files',
    'lab',
    'media'
  ],
  [
    'media-subs',
    'Subtitle tracks',
    'List embedded caption tracks, languages and formats',
    'Files',
    'lab',
    'media'
  ],
  [
    'zstd',
    'Zstandard compression',
    'Compress a file or UTF-8 text to a Zstandard frame',
    'Files',
    'lab',
    'zstd'
  ],
  [
    'unzstd',
    'Zstandard decompression',
    'Restore a bounded .zst file without sending it away',
    'Files',
    'lab',
    'zstd'
  ],
  [
    'gzip-compare',
    'Gzip vs Zstandard',
    'Compare size and download both compressed files',
    'Files',
    'lab',
    'zstd'
  ],
  [
    'postgres',
    'PostgreSQL practice',
    'Try SQL inside a temporary PGlite session',
    'Data',
    'lab',
    'postgres'
  ],
  [
    'jsonb',
    'Postgres JSONB explorer',
    'Query nested sample JSON with PostgreSQL operators',
    'Data',
    'lab',
    'postgres'
  ],
  [
    'window-sql',
    'Window function lab',
    'Explore rankings, partitions and running totals',
    'Data',
    'lab',
    'postgres'
  ],
  [
    'pdf-thumbnails',
    'PDF thumbnails',
    'Preview a range of document pages and download thumbnails',
    'Files',
    'lab',
    'pdf'
  ],
  ['pdf-png', 'PDF page to PNG', 'Export a selected page at a chosen scale', 'Files', 'lab', 'pdf'],
  [
    'pdf-contact',
    'PDF contact sheet',
    'Arrange selected pages in one downloadable grid',
    'Files',
    'lab',
    'pdf'
  ],
  [
    'ocr',
    'Screenshot OCR',
    'Recognize English or Turkish text in a local picture',
    'Images',
    'lab',
    'ocr'
  ],
  ['ocr-region', 'Region OCR', 'Recognize a rectangular area in an image', 'Images', 'lab', 'ocr'],
  [
    'pdf-ocr',
    'Scanned PDF OCR',
    'Render a selected PDF page and recognize its text',
    'Files',
    'lab',
    'ocr'
  ],
  [
    'formula',
    'Formula typesetter',
    'Preview a Typst expression and export a PDF',
    'Code',
    'lab',
    'typst'
  ],
  [
    'typst',
    'Typst course notes',
    'Typeset study notes with a live page preview',
    'Code',
    'lab',
    'typst'
  ],
  [
    'typst-check',
    'Typst diagnostics',
    'Find typesetting issues in a single-file document',
    'Code',
    'lab',
    'typst'
  ],
  [
    'video-frame',
    'Video frame capture',
    'Save a PNG at a specific time in a short video',
    'Files',
    'lab',
    'video'
  ],
  [
    'video-trim',
    'Trim a video',
    'Export a short silent WebM excerpt with FFmpeg',
    'Files',
    'lab',
    'video'
  ],
  [
    'video-gif',
    'Video to GIF',
    'Create a compact animated preview from a short video',
    'Files',
    'lab',
    'video'
  ],
  [
    'mermaid',
    'Mermaid renderer',
    'Preview diagrams and export SVG or PNG',
    'Code',
    'lab',
    'mermaid flowchart sequence diagram graph mmd uml'
  ],
  [
    'mermaid-presentation',
    'Mermaid presentation',
    'Present a full-window diagram with zoom, pan and touch controls',
    'Code',
    'lab',
    'mermaid viewer present presentation fullscreen mmd slides'
  ],
  [
    'mermaid-iframe',
    'Mermaid iframe',
    'Turn Mermaid code into a portable or interactive embed',
    'Code',
    'lab',
    'mermaid viewer iframe embed diagram html mmd'
  ],
  ...extraTools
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
