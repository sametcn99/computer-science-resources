import { expect, spyOn } from 'bun:test'
import { mkdtempSync, rmSync, statSync, chmodSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { createPublicKey, verify } from 'node:crypto'
import { openRuntime } from '../runtime'
import { startCrawler } from '../crawler-state'
import { botKeys } from '../../web/app/bot/status'
import { verifyBot } from '../../shared/bot-signature'
import { download } from '../download'

const root = mkdtempSync(tmpdir() + '/csbuddy-signed-')
const db = openRuntime(root)
const sleep = spyOn(Bun, 'sleep').mockResolvedValue(undefined)
const dns = spyOn(Bun.dns, 'lookup').mockResolvedValue([{ address: '8.8.8.8', family: 4, ttl: 60 }])
const network = spyOn(globalThis, 'fetch').mockRejectedValue(Error('Unexpected request'))
try {
  process.env.CSBUDDY_BOT_KEY_DIR = root
  expect(botKeys(db)).toEqual([])
  startCrawler(db)
  const keys = botKeys(db)
  expect(keys.length).toBe(1)
  expect(statSync(root + '/crawler.pk8').mode & 0o777).toBe(0o600)
  const restart = () =>
    Bun.spawnSync(
      [
        process.execPath,
        '-e',
        `
 import {signedHeaders} from './worker/signing'
 const headers=signedHeaders(new URL('https://example.org/'))
 if(!headers['signature-input'].includes('${keys[0].kid}'))process.exit(2)`
      ],
      { env: { CSBUDDY_BOT_KEY_DIR: root }, stderr: 'ignore', stdout: 'ignore' }
    )
  expect(restart().exitCode).toBe(0)
  chmodSync(root + '/crawler.pk8', 0o644)
  expect(restart().exitCode).not.toBe(0)
  chmodSync(root + '/crawler.pk8', 0o600)
  const start = 'https://example.org/feed?item=a%2Fb&b=2'
  const end = 'https://blog.example.org/activity.xml'
  network
    .mockResolvedValueOnce(new Response(null, { status: 404 }))
    .mockResolvedValueOnce(new Response(null, { status: 302, headers: { Location: end } }))
    .mockResolvedValueOnce(new Response('User-agent: *\nAllow: /'))
    .mockResolvedValueOnce(new Response('ok'))
  await download(new URL(start + '#ignored'), 'feed')
  expect(network).toHaveBeenCalledTimes(4)
  const used = new Set<string>()
  const claim = (id: string) => {
    if (used.has(id)) return false
    used.add(id)
    return true
  }
  const targets = [
    'https://example.org/robots.txt',
    start,
    'https://blog.example.org/robots.txt',
    end
  ]
  for (const [index, call] of network.mock.calls.entries()) {
    const h = new Headers(call[1]?.headers)
    const uri = targets[index]
    const req = {
      uri,
      method: 'GET',
      input: h.get('signature-input')!,
      signature: h.get('signature')!,
      userAgent: h.get('user-agent')!
    }
    const time = Number(/;created=(\d+)/.exec(req.input)![1])
    const base = [
      '"@method": GET',
      '"@target-uri": ' + uri,
      '"user-agent": ' + req.userAgent,
      '"@signature-params": ' + req.input.slice(8)
    ].join('\n')
    expect(
      verify(
        null,
        Buffer.from(base),
        createPublicKey({ key: keys[0], format: 'jwk' }),
        Buffer.from(req.signature.slice(9, -1), 'base64')
      )
    ).toBeTrue()
    for (const patch of [
      { method: 'POST' },
      { uri: uri + 'x' },
      { userAgent: 'other' },
      { input: req.input + ';bad=1' },
      { signature: 'csbuddy=:' + 'A'.repeat(86) + '==:' }
    ]) {
      expect(await verifyBot({ ...req, ...patch }, keys, claim, time)).toBeFalse()
    }
    expect(await verifyBot(req, [], claim, time)).toBeFalse()
    expect(await verifyBot(req, keys, claim, time + 120)).toBeFalse()
    expect(await verifyBot(req, keys, claim, time - 6)).toBeFalse()
    expect(await verifyBot(req, keys, claim, time)).toBeTrue()
    expect(await verifyBot(req, keys, claim, time)).toBeFalse()
  }
  console.log(
    'Verified Ed25519 key persistence, permissions, redirect targets, tampering, expiry and replay rejection.'
  )
} finally {
  sleep.mockRestore()
  dns.mockRestore()
  network.mockRestore()
  db.close()
  rmSync(root, { recursive: true, force: true })
}
