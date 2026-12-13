import {
  openSync,
  closeSync,
  cpSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  rmSync,
  writeFileSync
} from 'node:fs'
import { cpus, totalmem } from 'node:os'
import { resolve } from 'node:path'
import { report } from './report'
import { readOptions } from '../../cli-options'

const { flags, positionals } = readOptions([], ['--smoke'])
if (positionals.length || resolve(import.meta.dir, '../../..') !== process.cwd())
  throw Error(
    'From the CSBuddy root run bun --no-env-file scripts/performance/system/run.ts [--smoke]'
  )
const smoke = flags.has('--smoke')
const scripts = 'scripts/performance/system'
const git = (...args: string[]) => {
  const result = Bun.spawnSync(['git', ...args])
  if (result.exitCode) throw Error('Cannot read the local checkout')
  return result.stdout.toString().trimEnd()
}
const steps: { name: string; command: string; ms: number; status: string }[] = []
const meta = {
  started: new Date().toISOString(),
  mode: smoke ? 'smoke' : 'full',
  revision: git('rev-parse', 'HEAD'),
  dirty: !!git('status', '--porcelain'),
  bun: Bun.version,
  platform: process.platform,
  arch: process.arch,
  cpu: cpus()[0]?.model,
  cores: cpus().length,
  memory: totalmem(),
  workers: 4,
  steps
}
mkdirSync('.performance', { recursive: true })
const out = mkdtempSync(resolve('.performance/system-'))
const work = out + '/work'
console.log(out)
const env: Record<string, string> = {
  PATH: process.env.PATH!,
  HOME: process.env.HOME!,
  LANG: 'C.UTF-8',
  TZ: 'UTC',
  NO_COLOR: '1',
  NEXT_TELEMETRY_DISABLED: '1',
  UMAMI_SCRIPT_URL: '',
  CSBUDDY_BUILD_WORKERS: String(meta.workers),
  CSBUDDY_STORAGE: work + '/fixture',
  CSBUDDY_RESOURCE_ROOT: work + '/data/resources',
  TMPDIR: work + '/tmp'
}
if (process.env.PLAYWRIGHT_BROWSERS_PATH)
  env.PLAYWRIGHT_BROWSERS_PATH = process.env.PLAYWRIGHT_BROWSERS_PATH
const save = () => writeFileSync(out + '/run.json', JSON.stringify(meta, null, 2))
let stop = false
let active: Bun.Subprocess | undefined
let server: Bun.Subprocess | undefined
function terminate(child?: Bun.Subprocess) {
  if (!child || child.exitCode !== null || child.signalCode) return
  try {
    process.kill(-child.pid, 'SIGKILL')
  } catch {
    child.kill('SIGKILL')
  }
}
function interrupt() {
  stop = true
  terminate(active)
  terminate(server)
}
process.on('SIGINT', interrupt)
process.on('SIGTERM', interrupt)
function start(name: string, args: string[], cwd = work) {
  const file = openSync(out + '/' + name + '.log', 'w')
  try {
    return Bun.spawn([process.execPath, ...args], {
      cwd,
      env,
      detached: true,
      stdout: file,
      stderr: file
    })
  } finally {
    closeSync(file)
  }
}
async function run(name: string, args: string[], enabled = true) {
  if (stop) throw Error('Interrupted')
  const step = {
    name,
    command: 'bun ' + args.join(' ').replaceAll(out, '$OUT'),
    ms: 0,
    status: 'skipped'
  }
  steps.push(step)
  if (!enabled) {
    save()
    return false
  }
  console.log('→', name)
  const begin = performance.now()
  const child = start(name, args)
  active = child
  const timer = setTimeout(
    () => {
      step.status = 'timeout'
      terminate(child)
    },
    15 * 60 * 1000
  )
  const code = await child.exited
  clearTimeout(timer)
  active = undefined
  step.ms = Math.round(performance.now() - begin)
  if (step.status !== 'timeout') step.status = code === 0 ? 'ok' : 'failed'
  save()
  if (code) console.error(name, step.status)
  return code === 0
}
async function serve() {
  const listener = Bun.serve({ hostname: '127.0.0.1', port: 0, fetch: () => new Response() })
  const port = String(listener.port)
  await listener.stop(true)
  env.SITE_URL = 'http://127.0.0.1:' + port
  env.CSBUDDY_METRICS = out + '/server.jsonl'
  server = start(
    'server',
    [
      '--bun',
      '--preload',
      '../scripts/performance/server-metrics.ts',
      '../node_modules/next/dist/bin/next',
      'start',
      '-H',
      '127.0.0.1',
      '-p',
      port
    ],
    work + '/web'
  )
  for (let i = 0; i < 100 && !stop && server.exitCode === null; i++) {
    await Bun.sleep(200)
    try {
      const r = await fetch(env.SITE_URL + '/rss/meta.json', {
        redirect: 'error',
        signal: AbortSignal.timeout(1500)
      })
      if (r.ok && (await r.json()).count === 100 && server.exitCode === null) return true
    } catch {
      /* Next is still starting. */
    }
  }
  return false
}

try {
  save()
  mkdirSync(env.TMPDIR, { recursive: true })
  if (!existsSync('node_modules/next'))
    throw Error('Install dependencies with bun install --frozen-lockfile')
  // Keep the current checkout (including non-ignored edits), isolated from .env, local stores and active builds.
  for (const path of git('ls-files', '--cached', '--others', '--exclude-standard', '-z').split(
    '\0'
  )) {
    if (
      !path ||
      path.startsWith('.performance/') ||
      !existsSync(path) ||
      /(^|\/)\.env($|\.)/.test(path)
    )
      continue
    cpSync(path, work + '/' + path)
  }
  cpSync('node_modules', work + '/node_modules', { recursive: true, verbatimSymlinks: true })
  const fixture = await run('fixture', [scripts + '/local.ts', 'seed'])
  const build = await run('build', ['run', 'build'])
  for (const suite of ['rss', 'connections', 'telegram', 'discord'])
    await run('check-' + suite, ['run', 'check:' + suite])
  await run('local', [scripts + '/local.ts', 'measure', out + '/local.json'])
  await run('connections', ['run', 'benchmark:connections'])
  await run('catalog', ['run', 'benchmark:catalog'], build)
  await run('runtime', ['run', 'benchmark:runtime'], fixture)
  await run('ranking', ['scripts/performance/ranking.ts'], build && fixture)
  await run('indexed-pages', ['run', 'check:indexed-pages'], build && fixture)
  const ready = build && fixture && (await serve())
  if (build && fixture && !ready)
    steps.push({ name: 'server', command: 'next start', ms: 0, status: 'failed' })
  for (const suite of ['api', 'agents', 'pagination'])
    await run('check-' + suite, ['run', 'check:' + suite], ready)
  await run('edges', [scripts + '/edges.ts', '--output', out + '/edges.json'], ready)
  const bench = (name: string, script: string, runs: number, args: string[] = []) =>
    run(
      name,
      [script, '--runs', String(runs), '--output', out + '/' + name + '.json', ...args],
      ready
    )
  await bench('services', 'scripts/performance/services.ts', smoke ? 6 : 60, ['--concurrency', '6'])
  await bench('agents', 'scripts/performance/agents.ts', smoke ? 2 : 40, ['--publisher', 'first'])
  await bench('native', 'scripts/performance/native.ts', smoke ? 2 : 30)
  await bench('payloads', 'scripts/performance/payloads.ts', 1)
  for (const profile of ['desktop', 'mobile']) {
    await bench('load-' + profile, 'scripts/benchmark.ts', smoke ? 1 : 10, ['--profile', profile])
    await bench('journey-' + profile, 'scripts/performance/journeys.ts', smoke ? 1 : 20, [
      '--profile',
      profile,
      '--latency',
      profile === 'mobile' ? '80' : '0'
    ])
  }
  await run('screens', ['scripts/performance/screens.ts', '--output', out + '/screens'], ready)
  await bench('mixed', 'scripts/performance/mixed.ts', smoke ? 6 : 300, [
    '--concurrency',
    '4',
    '--pause',
    '150'
  ])
  if (ready && existsSync(out + '/mixed.json')) {
    const { before, after } = await Bun.file(out + '/mixed.json').json()
    if (JSON.stringify(before) !== JSON.stringify(after)) steps.at(-1)!.status = 'dataset changed'
    await run('metrics', [
      'scripts/performance/mixed-report.ts',
      out + '/mixed.json',
      out + '/server.jsonl'
    ])
  }
  terminate(server)
  await server?.exited
  server = undefined
  await bench('details', scripts + '/details.ts', smoke ? 1 : 9)
} catch (error) {
  steps.push({ name: 'runner', command: String(error), status: 'failed', ms: 0 })
  console.error(error)
} finally {
  terminate(server)
  await server?.exited
  save()
  rmSync(work, { recursive: true, force: true })
  console.log(out + '/run.json')
  report(out)
}
if (steps.some((step) => step.status !== 'ok')) process.exitCode = 1
