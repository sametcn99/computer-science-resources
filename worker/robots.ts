import { pacer } from './pacing'
import { count, crawlerDB, savePreference } from './crawler-state'
import { allowed, parseRobots, type Mode, type Robots } from '../shared/robots'
export { allowed, parseRobots, matchingRule, type Robots } from '../shared/robots'

export class RobotsDenied extends Error {
  constructor(public readonly allPreviews: boolean) {
    super('Disallowed by robots.txt')
  }
}

type Policy = Robots & { expires: number; cost: number; error?: Error }
const cache = new Map<string, Policy>()
const pending = new Map<string, Promise<Policy>>()
let total = 0

async function load(origin: string, read: () => Promise<Robots>, refresh: boolean) {
  let policy: Policy
  try {
    const host = new URL(origin).hostname
    const db = crawlerDB()
    const previous = db
      ?.query<{ policy: string; expires: number }, [string, number]>(
        'SELECT policy,expires FROM crawler_rules WHERE host=? AND expires>?'
      )
      .get(host, Date.now())
    const cached = refresh ? undefined : previous
    const result: Robots = cached ? JSON.parse(cached.policy) : await read()
    const { rules } = result
    const expires = cached?.expires ?? Date.now() + 3600000
    if (!cached && db) {
      db.transaction(() => {
        savePreference(host, result.links)
        db.query('INSERT OR REPLACE INTO crawler_rules VALUES(?,?,?)').run(
          host,
          JSON.stringify(result),
          expires
        )
        // Only a confirmed rule transition can advance a robots-denied retry.
        // HTTP failures, Retry-After, validators and publication history stay intact.
        if (refresh && previous) {
          const prior: Robots = JSON.parse(previous.policy)
          const targets = db
            .query<{ url: string }, [string, string]>(
              'SELECT url FROM feeds WHERE url GLOB ? AND error=? AND failures>0'
            )
            .all(origin + '/*', String(new RobotsDenied(false)))
          for (const row of targets) {
            const target = new URL(row.url)
            if (!allowed(target, prior, 'feed') && allowed(target, result, 'feed'))
              db.run('UPDATE feeds SET due=min(due,?) WHERE url=?', [Date.now(), row.url])
          }
        }
      })()
    }
    pacer.delay(host, result.delay)
    const cost = rules.reduce((sum, r) => sum + r.pattern.length + 64, 256)
    policy = { ...result, cost, expires }
  } catch (error) {
    // An unsuccessful interactive lookup must never install an empty allow policy.
    if (refresh) throw error
    policy = {
      ...parseRobots(''),
      cost: 256,
      expires: Date.now() + 300000,
      error: error instanceof Error ? error : Error('robots.txt unavailable')
    }
  }
  const old = cache.get(origin)
  if (old) {
    total -= old.cost
    cache.delete(origin)
  }
  cache.set(origin, policy)
  total += policy.cost
  while (cache.size > 4096 || total > 8 * 1024 * 1024) {
    const oldest = cache.keys().next().value!
    total -= cache.get(oldest)!.cost
    cache.delete(oldest)
  }
  return policy
}

function resolvePolicy(origin: string, read: () => Promise<Robots>, refresh = false) {
  const running = pending.get(origin)
  if (running) return running
  const task = load(origin, read, refresh).finally(() => pending.delete(origin))
  pending.set(origin, task)
  return task
}

export async function refreshRobots(url: URL, read: () => Promise<Robots>) {
  const policy = await resolvePolicy(url.origin, read, true)
  if (policy.error) throw policy.error
  return policy
}

export async function checkRobots(url: URL, read: () => Promise<string>, mode: Mode = 'feed') {
  const origin = url.origin
  let policy = pending.has(origin) ? await pending.get(origin) : cache.get(origin)
  if (policy && policy.expires <= Date.now()) {
    cache.delete(origin)
    total -= policy.cost
    policy = undefined
  }
  if (!policy) {
    policy = await resolvePolicy(origin, async () => parseRobots(await read()))
  }
  if (policy.error) throw policy.error
  if (!allowed(url, policy, mode)) {
    count('blocked')
    throw new RobotsDenied(
      !policy.previews ||
        (policy.rules.some((r) => !r.allow && r.pattern === '/') &&
          !policy.rules.some((r) => r.allow))
    )
  }
}
