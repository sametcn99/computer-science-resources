import type { Database } from 'bun:sqlite'
import type { Directory } from './directory'
import type { publisher } from './publisher'

type Api = Pick<ReturnType<typeof publisher>, 'postDirectory' | 'pin' | 'unpin'>
type State = {
  current: number | null
  published: string | null
  next: number | null
  revision: string | null
  previous: number | null
  since: number
  changed: number
  checked: string | null
}

// Persist each acknowledgement before the next API call. Only the prior ID
// recorded by this publisher is ever passed to unpinChatMessage.
export function directorySync(db: Database, channel: string) {
  db.run(`CREATE TABLE IF NOT EXISTS channel_directory(
 channel TEXT PRIMARY KEY,current INTEGER,published TEXT,next INTEGER,revision TEXT,previous INTEGER,
 since INTEGER DEFAULT 0,changed INTEGER DEFAULT 0,checked TEXT)`)
  db.run('INSERT OR IGNORE INTO channel_directory(channel) VALUES(?)', [channel])
  const read = db.query<State, [string]>('SELECT * FROM channel_directory WHERE channel=?')
  return async function sync(
    chat: number,
    api: Api,
    entry: Directory | undefined,
    now = Date.now()
  ) {
    const state = read.get(channel)!
    if (state.previous !== null) {
      await api.unpin(chat, state.previous)
      db.run('UPDATE channel_directory SET previous=NULL WHERE channel=?', [channel])
      return true
    }
    if (state.next !== null) {
      await api.pin(chat, state.next)
      db.run(
        'UPDATE channel_directory SET previous=current,current=next,published=revision,next=NULL,revision=NULL,checked=NULL,since=0,changed=0 WHERE channel=?',
        [channel]
      )
      return true
    }
    if (!entry || state.published === entry.hash) {
      if (state.checked)
        db.run('UPDATE channel_directory SET checked=NULL,since=0,changed=0 WHERE channel=?', [
          channel
        ])
      return false
    }
    if (state.current !== null) {
      const since = state.since || now
      const changed = state.checked === entry.hash ? state.changed : now
      if (state.checked !== entry.hash)
        db.run('UPDATE channel_directory SET checked=?,since=?,changed=? WHERE channel=?', [
          entry.hash,
          since,
          now,
          channel
        ])
      // Coalesce a burst of RSS discoveries without waiting indefinitely.
      if (now - changed < 300000 && now - since < 1800000) return false
    }
    const id = await api.postDirectory(chat, entry)
    db.run('UPDATE channel_directory SET next=?,revision=? WHERE channel=?', [
      id,
      entry.hash,
      channel
    ])
    return true
  }
}
