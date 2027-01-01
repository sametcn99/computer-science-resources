import { engines } from './build-engines'
import { packageExtension } from './extension'
import { mkdirSync, mkdtempSync, rmSync } from 'node:fs'
import { workerIds } from '../app/tools/registry'
import { enabled } from '../app/discovery/features'
const root = 'web/public/start-kit'
const temp = mkdtempSync('web/.tailwind/start-')
const files = ['offline.css', 'offline.html', 'offline.js']
const enabledTools = enabled('tools')
async function build(input: string, file: string, definitions: Record<string, string> = {}) {
  const { success, outputs, logs } = await Bun.build({
    entrypoints: [input],
    target: 'browser',
    format: 'iife',
    minify: true,
    define: {
      'process.env.NODE_ENV': '"production"',
      ...definitions,
      TOOLS: String(enabledTools),
      LEARNING: String(enabled('learning')),
      PERSONALIZATION: String(enabled('personalization'))
    }
  })
  if (!success || outputs.length !== 1) throw Error('Start kit failed: ' + logs.join('\n'))
  await Bun.write(root + '/' + file, outputs[0])
}
try {
  mkdirSync(root, { recursive: true })
  await Bun.write(root + '/offline.html', Bun.file('web/kit/offline.html'))
  await build('web/kit/offline.tsx', 'offline.js')
  if (!enabledTools) for (const id of workerIds) rmSync(root + '/' + id + '.js', { force: true })
  if (enabledTools)
    for (const id of workerIds) {
      if (id === 'lab') {
        await build('web/kit/lab.ts', 'lab.js', { LAB_FILES: JSON.stringify(await engines()) })
        files.push('lab.js')
        continue
      }
      const entry = temp + '/' + id + '.ts'
      await Bun.write(
        entry,
        "import {listen} from '../../kit/operation'; import {run} from '../../kit/" +
          id +
          "';listen(run)"
      )
      await build(entry, id + '.js')
      files.push(id + '.js')
    }
  const assets =
    enabled('offline-start') && enabled('workspace') && enabled('start')
      ? files.map((f) => '/start-kit/' + f)
      : []
  const source = await Bun.file('web/kit/worker.js').text()
  const hash = new Bun.CryptoHasher('sha256')
  hash.update(source)
  for (const path of assets) hash.update(await Bun.file('web/public' + path).arrayBuffer())
  const version = hash.digest('hex').slice(0, 20)
  await Bun.write(
    'web/public/start-worker.js',
    'const version="' + version + '",assets=' + JSON.stringify(assets) + ';\n' + source
  )
} finally {
  rmSync(temp, { recursive: true, force: true })
}
if (enabled('new-tab') && enabled('workspace') && enabled('start')) await packageExtension()
else rmSync('web/public/csbuddy-start.zip', { force: true })
