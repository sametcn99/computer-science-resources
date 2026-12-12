import { Database } from 'bun:sqlite'
import { expect, test } from 'bun:test'
import { config } from '../config'
import { categoryTags, directory, type Inventory, type Sources } from '../directory'
import { directorySync } from '../directory-sync'
import { message, sample } from '../message'
import { publisher } from '../publisher'

const index: Inventory = {
  resources: 1200,
  revision: 'test',
  groups: [{ name: 'Articles & research', topics: ['Personal Blogs', 'Technical Articles'] }]
}
const sources: Sources = [
  ['https://example.org/', 'Example Blog'],
  ['https://example.com/', 'Monthly Updates']
]
const entry = directory(index, sources)!
const next = directory({ ...index, revision: 'changed' }, sources)!
const settings = config({ TELEGRAM_BOT_TOKEN: '1:fake' })!

test('the directory shares category, topic and publisher tags with new posts', () => {
  expect(settings.directory).toBeFalse()
  expect(entry.html).toContain('Articles &amp; research')
  const source = { name: 'Example Blog', topic: 'Personal Blogs', url: 'https://example.org/' }
  const body = message({ ...sample, source }, settings, categoryTags(index).get(source.topic))
  for (const tag of ['#ArticlesResearch', '#PersonalBlogs', '#ExampleBlog']) {
    expect(entry.html).toContain(tag)
    expect(body.text).toContain(tag)
  }
  expect(directory(index, [])).toBeUndefined()
  expect(directory(index, sources.toReversed())?.hash).toBe(entry.hash)
  expect(next.hash).not.toBe(entry.hash)
  expect(directory(index, sources.slice(1))?.hash).not.toBe(entry.hash)
  expect(() =>
    directory(
      index,
      Array.from({ length: 900 }, (_, i) => ['https://a.example/' + i, 'long'.repeat(16) + i])
    )
  ).toThrow('too large')
})

test('post once, retry pin on restart, then unpin only the prior catalog after a stable change', async () => {
  const db = new Database(':memory:')
  const actions: string[] = []
  let id = 30
  let fail = true
  const api = {
    async postDirectory() {
      actions.push('post')
      return ++id
    },
    async pin(_chat: number, message: number) {
      actions.push('pin ' + message)
      if (fail) {
        fail = false
        throw Error('retry')
      }
      return true as const
    },
    async unpin(_chat: number, message: number) {
      actions.push('unpin ' + message)
      return true as const
    }
  }
  const sync = directorySync(db, '@test')
  await sync(-1, api, entry, 100)
  await expect(sync(-1, api, entry, 200)).rejects.toThrow('retry')
  const restart = directorySync(db, '@test')
  await restart(-1, api, entry, 300)
  expect(await restart(-1, api, entry, 500)).toBeFalse()
  expect(await restart(-1, api, next, 600)).toBeFalse()
  expect(await restart(-1, api, next, 300599)).toBeFalse()
  await restart(-1, api, next, 300600)
  await restart(-1, api, next, 300700)
  await directorySync(db, '@test')(-1, api, next, 300800)
  expect(await restart(-1, api, next, 300900)).toBeFalse()
  expect(actions).toEqual(['post', 'pin 31', 'pin 31', 'post', 'pin 32', 'unpin 31'])
  db.close()
})

test('grammY sends one rich message with the same HTML as the preview and never edits or deletes', async () => {
  const requests: { method: string; body: Record<string, unknown> }[] = []
  let permitted = false
  const api = publisher(settings, (async (url: string, init: RequestInit) => {
    const method = url.split('/').at(-1)!
    requests.push({ method, body: JSON.parse(String(init.body)) })
    const result =
      method === 'getMe'
        ? { id: 1 }
        : method === 'getChatMember'
          ? { status: 'administrator', can_post_messages: permitted, can_edit_messages: false }
          : method === 'sendRichMessage'
            ? { message_id: 123 }
            : true
    return Response.json({ ok: true, result })
  }) as unknown as typeof fetch)
  await expect(api.postDirectory(-1, entry)).rejects.toMatchObject({ code: 403 })
  permitted = true
  await api.pin(-1, await api.postDirectory(-1, entry))
  await api.unpin(-1, 57)
  expect(requests.map((r) => r.method)).toEqual([
    'getMe',
    'getChatMember',
    'getMe',
    'getChatMember',
    'sendRichMessage',
    'pinChatMessage',
    'unpinChatMessage'
  ])
  expect(requests[4].body).toMatchObject({
    rich_message: { html: entry.html },
    reply_markup: entry.keyboard
  })
  expect(requests[6].body).toMatchObject({ chat_id: -1, message_id: 57 })
})
