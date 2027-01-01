import { initialize, transform } from 'esbuild-wasm/lib/browser.js'
import { asset, bytes } from './helpers'
export async function run({ text, id, base, mode }) {
  await initialize({ wasmURL: base + 'esbuild.wasm', worker: false })
  const loader =
    id === 'ts-js' ? 'ts' : id === 'jsx' ? mode.toLowerCase() : mode === 'CSS' ? 'css' : 'js'
  const { code, warnings } = await transform(text, {
    loader,
    minify: id === 'minify',
    target: id === 'ts-js' ? mode.toLowerCase() : 'esnext'
  })
  return {
    value: code || 'No emitted code.',
    summary:
      bytes(text).length + ' → ' + bytes(code).length + ' bytes · ' + warnings.length + ' warnings',
    downloads: [asset('output.' + (loader === 'css' ? 'css' : 'js'), code)]
  }
}
