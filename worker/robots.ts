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

async function load(origin: string, read: () => Promise<string>) {
  let policy: Policy
  try {
    const host = new URL(origin).hostname
    const db = crawlerDB()
    const cached = db
      ?.query<{ policy: string; expires: number }, [string, number]>(
        'SELECT policy,expires FROM crawler_rules WHERE host=? AND expires>?'
      )
      .get(host, Date.now())
    const result: Robots = cached ? JSON.parse(cached.policy) : parseRobots(await read())
    const { rules } = result
    const expires = cached?.expires ?? Date.now() + 3600000
    if (!cached && db) {
      savePreference(host, result.links)
      db.query('INSERT OR REPLACE INTO crawler_rules VALUES(?,?,?)').run(
        host,
        JSON.stringify(result),
        expires
      )
    }
    pacer.delay(host, result.delay)
    const cost = rules.reduce((sum, r) => sum + r.pattern.length + 64, 256)
    policy = { ...result, cost, expires }
  } catch (error) {
    policy = {
      ...parseRobots(''),
      cost: 256,
      expires: Date.now() + 300000,
      error: error instanceof Error ? error : Error('robots.txt unavailable')
    }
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

export async function checkRobots(url: URL, read: () => Promise<string>, mode: Mode = 'feed') {
  const origin = url.origin
  let policy = cache.get(origin)
  if (policy && policy.expires <= Date.now()) {
    cache.delete(origin)
    total -= policy.cost
    policy = undefined
  }
  if (!policy) {
    const task = pending.get(origin) ?? load(origin, read).finally(() => pending.delete(origin))
    pending.set(origin, task)
    policy = await task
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
