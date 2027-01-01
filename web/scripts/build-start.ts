import { engines } from './build-engines'
import { packageExtension } from './extension'
import { mkdirSync, mkdtempSync, rmSync } from 'node:fs'
import { workerIds } from '../app/tools/registry'
import { enabled } from '../app/discovery/features'
const root = 'web/public/start-kit'
const temp = mkdtempSync('web/.tailwind/start-')
const files = ['offline.css', 'offline.js']
const enabledTools = enabled('tools')
async function build(input: string, file: string, definitions: Record<string, string> = {}) {
  const { success, outputs, logs } = await Bun.build({
    entrypoints: [input],
    target: 'browser',
    format: 'iife',
    minify: true,
    define: {
      'process.env.NODE_ENV': '"production"',
      'process.env.CSBUDDY_KIT_VERSION': '""',
      'process.env.NEXT_PUBLIC_CSBUDDY_DISABLED': JSON.stringify(
        Bun.env.NEXT_PUBLIC_CSBUDDY_DISABLED ?? ''
      ),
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
  const active = enabled('offline-start') && enabled('workspace') && enabled('start')
  const shell = active ? await Bun.file('web/kit/offline.html').text() : ''
  const assets = files.map((f) => '/start-kit/' + f)
  const source = await Bun.file('web/kit/worker.js').text()
  const hash = new Bun.CryptoHasher('sha256')
  hash.update(source)
  const integrity: Record<string, string> = {}
  for (const path of assets) {
    const bytes = await Bun.file('web/public' + path).arrayBuffer()
    integrity[path] = 'sha256-' + new Bun.CryptoHasher('sha256').update(bytes).digest('base64')
  }
  hash.update(JSON.stringify([shell, integrity]))
  const version = hash.digest('hex').slice(0, 20)
  await Bun.write('web/.tailwind/start-version', version)
  await Bun.write(
    'web/public/start-worker.js',
    'const version="' +
      version +
      '",shell=' +
      JSON.stringify(shell) +
      ',integrity=' +
      JSON.stringify(active ? integrity : {}) +
      ';\n' +
      source
  )
} finally {
  rmSync(temp, { recursive: true, force: true })
}
if (enabled('new-tab') && enabled('workspace') && enabled('start')) await packageExtension()
else rmSync('web/public/csbuddy-start.zip', { force: true })
