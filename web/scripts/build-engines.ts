import { mkdirSync, readdirSync, copyFileSync, rmSync } from 'node:fs'
import { basename } from 'node:path'

const pdf = ['@hyzyla/pdfium/dist/pdfium.wasm']
export const assets: Record<string, string[]> = {
  mermaid: [],
  photon: ['@silvia-odwyer/photon/photon_rs_bg.wasm'],
  raster: [
    '@resvg/resvg-wasm/index_bg.wasm',
    '@typst-wasm/fonts/dist/files/LibertinusSerif-Regular.otf'
  ],
  brotli: ['brotli-wasm/pkg.web/brotli_wasm_bg.wasm'],
  jxl: ['@jsquash/jxl/codec/enc/jxl_enc_simd.wasm'],
  qoi: ['@jsquash/qoi/codec/enc/qoi_enc.wasm'],
  jq: ['jq-wasm/dist/build/jq.wasm'],
  checksums: [],
  documents: [],
  explorer: [],
  colours: [],
  bundles: [],
  metadata: [],
  favicon: [],
  graph: [],
  wat: [],
  duck: [
    'parquet-wasm/esm/parquet_wasm_bg.wasm',
    '@duckdb/duckdb-wasm/dist/duckdb-mvp.wasm',
    '@duckdb/duckdb-wasm/dist/duckdb-browser-mvp.worker.js'
  ],
  syntax: [
    'web-tree-sitter/web-tree-sitter.wasm',
    ...[
      'python',
      'javascript',
      'bash',
      'c-sharp',
      'cpp',
      'css',
      'go',
      'ini',
      'java',
      'php',
      'powershell',
      'regex',
      'ruby',
      'rust',
      'tsx',
      'typescript'
    ].map((lang) => '@vscode/tree-sitter-wasm/wasm/tree-sitter-' + lang + '.wasm')
  ],
  barcode: ['zxing-wasm/dist/full/zxing_full.wasm'],
  codecs: [
    'avif/codec/enc/avif_enc_simd.wasm',
    'jpeg/codec/enc/mozjpeg_enc.wasm',
    'webp/codec/enc/webp_enc_simd.wasm',
    'oxipng/codec/pkg/squoosh_oxipng_bg.wasm'
  ].map((f) => '@jsquash/' + f),
  sqlite: ['sql.js/dist/sql-wasm-browser.wasm'],
  transpile: ['esbuild-wasm/esbuild.wasm'],
  archive: ['libarchive.js/dist/worker-bundle.js', 'libarchive.js/dist/libarchive.wasm'],
  media: ['mediainfo.js/dist/MediaInfoModule.wasm'],
  zstd: ['@bokuweb/zstd-wasm/dist/web/zstd.wasm'],
  postgres: ['pglite.data', 'pglite.wasm', 'initdb.wasm'].map(
    (f) => '@electric-sql/pglite/dist/' + f
  ),
  pdf,
  ocr: [
    ...pdf,
    'tesseract.js/dist/worker.min.js',
    'tesseract.js-core/tesseract-core-lstm.wasm.js',
    ...['tur', 'eng'].map(
      (v) => '@tesseract.js-data/' + v + '/4.0.0_best_int/' + v + '.traineddata.gz'
    )
  ],
  typst: [
    ...pdf,
    '@myriaddreamin/typst-ts-web-compiler/pkg/typst_ts_web_compiler_bg.wasm',
    ...[
      'LibertinusSerif-Regular.otf',
      'LibertinusSerif-Bold.otf',
      'LibertinusSerif-Italic.otf',
      'NewCMMath-Regular.otf',
      'DejaVuSansMono.ttf'
    ].map((f) => '@typst-wasm/fonts/dist/files/' + f)
  ],
  video: ['@ffmpeg/core/dist/esm/ffmpeg-core.wasm']
}
export async function engines() {
  const root = 'web/public/start-engines'
  rmSync(root, { recursive: true, force: true })
  mkdirSync(root, { recursive: true })
  const result: Record<
    string,
    {
      url: string
      files: string[]
      bytes: number
      hashes: Record<string, string>
      integrity?: string
    }
  > = {}
  for (const [name, files] of Object.entries(assets)) {
    const entry = 'web/engines/' + name + '.js'
    // Typst's dummy file access callbacks otherwise use dynamic JS evaluation.
    // Only implement the fixed callbacks. All other helper calls fail closed.
    const build = await Bun.build({
      entrypoints: [entry],
      format: name === 'mermaid' ? 'iife' : 'esm',
      target: 'browser',
      minify: true,
      plugins:
        name === 'typst'
          ? [
              {
                name: 'typst-browser',
                setup(build) {
                  build.onLoad({ filter: /typst_ts_web_compiler\.mjs$/ }, async ({ path }) => {
                    const source = await Bun.file(path).text()
                    const contents =
                      source.replaceAll('new Function(', 'typstHelper(') +
                      '\nfunction typstHelper(...args){if(args[0]==="return 0")return ()=>0;if(args[0]==="return true")return ()=>true;if(args[0]==="path"&&args[1]==="return path")return path=>path;return ()=>{throw new Error("Local source only.")}}'
                    return { contents, loader: 'js' }
                  })
                }
              }
            ]
          : [],
      define: { 'process.env.NODE_ENV': '"production"' }
    })
    if (!build.success || build.outputs.length !== 1) throw Error('Cannot bundle ' + entry)
    // The diagram engine runs as a pinned script in a sandboxed srcdoc, never in the app.
    const bundle =
      name === 'mermaid'
        ? new Blob([
            (await build.outputs[0].text())
              .replace(/<\/script/gi, '<\\/script')
              .replace(/\r\n?/g, '\n')
          ])
        : build.outputs[0]
    const hash = new Bun.CryptoHasher('sha256')
    hash.update(await bundle.arrayBuffer())
    for (const f of files) hash.update(await Bun.file('node_modules/' + f).arrayBuffer())
    const folder = name + '-' + hash.digest('hex').slice(0, 16)
    const dir = root + '/' + folder
    mkdirSync(dir)
    await Bun.write(dir + '/run.js', bundle)
    let bytes = bundle.size
    for (const path of files) {
      const src = 'node_modules/' + path
      copyFileSync(src, dir + '/' + basename(path))
      bytes += Bun.file(src).size
    }
    const entries = readdirSync(dir).sort()
    const hashes: Record<string, string> = {}
    for (const file of entries) {
      const content = await Bun.file(dir + '/' + file).arrayBuffer()
      hashes[file] = 'sha256-' + new Bun.CryptoHasher('sha256').update(content).digest('base64')
    }
    result[name] = { url: '/start-engines/' + folder + '/', files: entries, bytes, hashes }
    if (name === 'mermaid') result[name].integrity = hashes['run.js']
  }
  return result
}
