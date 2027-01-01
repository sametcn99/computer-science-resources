import { initialize, transform } from 'esbuild-wasm/lib/browser.js'
import { asset, bytes } from './helpers'
export async function run({ text, id, base, mode }) {
  await initialize({ wasmURL: base + 'esbuild.wasm', worker: false })
  const loader =
    id === 'css-modules'
      ? 'local-css'
      : id === 'css-compat'
        ? 'css'
        : id === 'ts-js'
          ? 'ts'
          : ['JS', 'JSX', 'TSX', 'TS', 'CSS'].includes(mode)
            ? mode.toLowerCase()
            : 'js'
  const ext = loader.endsWith('css') ? 'css' : 'js'
  const sourceMap = id === 'code-source-map'
  const { code, map, warnings } = await transform(text, {
    loader,
    minify: id === 'minify' || id === 'css-modules',
    target: ['ts-js', 'code-target', 'css-compat'].includes(id) ? mode.toLowerCase() : 'esnext',
    format: id === 'code-modules' ? (mode === 'CommonJS' ? 'cjs' : mode.toLowerCase()) : undefined,
    sourcefile: 'input.' + loader,
    sourcemap: sourceMap ? 'external' : false,
    drop: id === 'code-clean' ? ['debugger', 'console'] : undefined,
    charset: id === 'code-ascii' ? 'ascii' : 'utf8'
  })
  if (id === 'code-validate')
    return {
      value: 'Syntax accepted.\n' + warnings.map((w) => w.text).join('\n'),
      summary: 'Syntax only. No type checking or code execution.'
    }
  const name = 'output.' + ext
  const link =
    ext === 'css'
      ? '/*# sourceMappingURL=' + name + '.map */'
      : '//# sourceMappingURL=' + name + '.map'
  const result = code + (sourceMap ? '\n' + link + '\n' : '')
  const downloads = [asset(name, result)]
  if (sourceMap) downloads.push(asset(name + '.map', map, 'application/json'))
  return {
    value: result || 'No emitted code.',
    summary:
      bytes(text).length +
      ' → ' +
      bytes(result).length +
      ' bytes · ' +
      warnings.length +
      ' warnings',
    downloads
  }
}
