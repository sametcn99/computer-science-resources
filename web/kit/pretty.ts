import { format } from 'prettier/standalone'
import * as babel from 'prettier/plugins/babel'
import * as estree from 'prettier/plugins/estree'
import * as html from 'prettier/plugins/html'
import * as postcss from 'prettier/plugins/postcss'
import * as graphql from 'prettier/plugins/graphql'
import * as markdown from 'prettier/plugins/markdown'
import * as glimmer from 'prettier/plugins/glimmer'
import { type Input, Invalid, requireInput as check } from './operation'

const parsers: Record<string, string> = {
  javascript: 'babel',
  typescript: 'babel-ts',
  'html-format': 'html',
  'css-format': 'css',
  'markdown-format': 'markdown',
  flow: 'babel-flow'
}
export async function run({ id, text, mode, options }: Input) {
  check(
    id && text.trim() && text.length <= 100000,
    'Enter up to 100,000 characters of source code.'
  )
  try {
    return await format(text, {
      printWidth: Math.max(40, Math.min(160, Number(options?.width) || 80)),
      singleQuote: options?.quotes === 'Single',
      semi: options?.semi !== 'As needed',
      endOfLine: options?.lineEnd === 'CRLF' ? 'crlf' : 'lf',
      parser: parsers[id] ?? id,
      plugins: [babel, estree, html, postcss, graphql, markdown, glimmer],
      tabWidth: mode === '4 spaces' ? 4 : 2,
      useTabs: mode === 'Tabs',
      embeddedLanguageFormatting: 'off'
    })
  } catch (e) {
    throw new Invalid(e instanceof Error ? e.message.slice(0, 240) : 'Check the source syntax.')
  }
}
