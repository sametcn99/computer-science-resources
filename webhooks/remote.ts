import type { Config } from '../shared/connections'
import { signed } from '../security/service'
import { send as direct } from './config'

export const remote = Bun.env.DELIVERY_SERVICE
export async function invoke(path: string, body: unknown) {
  const reply = await fetch(remote + path, signed('engine', path, body))
  if (!reply.ok) throw Error('Destination unavailable')
  return reply.json()
}
export async function send(...args: Parameters<typeof direct>): ReturnType<typeof direct> {
  if (!remote) return direct(...args)
  const [c, body, id, stop, notification] = args
  return invoke('/send', { c, body, id, stop, notification })
}
export function register(
  config: Config,
  owner: string,
  previous: Config | undefined,
  packet: unknown
) {
  return invoke('/prepare', {
    config,
    owner,
    previous: previous?.secret,
    packet,
    fresh: !previous
  }) as Promise<Config>
}
