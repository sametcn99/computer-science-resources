export const tools = [
  ['json', 'JSON formatter', 'Format, minify and validate JSON'],
  ['timestamp', 'Unix timestamp', 'Convert dates, seconds and milliseconds'],
  ['uuid', 'UUID generator', 'Create random version 4 identifiers'],
  ['base64', 'Base64', 'Encode and decode UTF-8 text'],
  ['url', 'URL encoding', 'Encode and decode a URL component'],
  ['jwt', 'JWT viewer', 'Inspect a token header and payload'],
  ['diff', 'Text diff', 'Compare two texts line by line'],
  ['base', 'Number bases', 'Convert integers without losing precision'],
  ['cron', 'Cron preview', 'Preview upcoming local or UTC runs'],
  ['color', 'CSS colors', 'Convert HEX, RGB, HSL and alpha'],
  ['regex', 'Regex tester', 'Match a pattern against sample text']
] as const
export type Tool = (typeof tools)[number][0]
export const aliases: Record<Tool, string> = {
  json: 'prettify minify validate beautify',
  timestamp: 'epoch date time unix milliseconds iso',
  uuid: 'guid v4 id',
  base64: 'b64 encode decode',
  url: 'uri percent escape unescape',
  jwt: 'token decoder payload',
  diff: 'compare patch lines',
  base: 'binary hex octal decimal integer radix',
  cron: 'schedule crontab utc',
  color: 'css rgb hex hsl alpha',
  regex: 'regular expression regexp match'
}
export const toolIds = tools.map((t) => t[0])
export const isTool = (id: string): id is Tool => tools.some(([key]) => key === id)
