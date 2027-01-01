import mediaInfoFactory from 'mediainfo.js'
import { asset, json, bytes } from './helpers'
function silent() {
  const a = new Uint8Array(8044),
    d = new DataView(a.buffer)
  a.set(bytes('RIFF'))
  d.setUint32(4, 8036, true)
  a.set(bytes('WAVEfmt '), 8)
  for (const [i, v] of [
    [16, 16],
    [20, 1],
    [22, 1],
    [24, 8000],
    [28, 8000],
    [32, 1],
    [34, 8]
  ])
    d.setUint16(i, v, true)
  a.set(bytes('data'), 36)
  d.setUint32(40, 8000, true)
  a.fill(128, 44)
  return new Blob([a])
}
export async function run({ file, id, base, mode, text }) {
  const parser = await mediaInfoFactory({
    format: 'object',
    locateFile: () => base + 'MediaInfoModule.wasm'
  })
  const input = file ?? silent()
  try {
    const info = await parser.analyzeData(
      input.size,
      async (length, start) =>
        new Uint8Array(await input.slice(start, start + length).arrayBuffer())
    )
    const rows = info.media?.track ?? []
    const tracks = rows.filter((v) =>
      id === 'media-subs'
        ? v['@type'] === 'Text' &&
          (text.toLowerCase() === 'all' ||
            (v.Language ?? '').toLowerCase().includes(text.toLowerCase()))
        : !mode || mode === 'All' || mode === v['@type']
    )
    const value = json(
      id === 'media-codecs'
        ? {
            title: text,
            tracks: tracks.map((t) =>
              Object.fromEntries(
                Object.entries(t).filter(([k]) =>
                  /type|format|codec|bitrate|channels|duration|height|width|framerate/i.test(k)
                )
              )
            )
          }
        : tracks
    )
    return {
      value: tracks.length ? value : 'No matching tracks in this file.',
      summary: file?.name ?? 'Demo · one second of silent WAV audio',
      downloads: [asset('tracks.json', value, 'application/json')]
    }
  } finally {
    parser.close()
  }
}
