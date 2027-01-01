import createFFmpegCore from '@ffmpeg/core'
import { asset, guard, number } from './helpers'
export async function run({ file, id, base, text, other }) {
  const core = await createFFmpegCore({
    wasmBinary: new Uint8Array(await (await fetch(base + 'ffmpeg-core.wasm')).arrayBuffer())
  })
  const log = []
  core.setLogger(({ message }) => {
    log.push(message)
    if (log.length > 6) log.shift()
  })
  const exec = (args) => {
    const status = core.exec(
      '-v',
      'error',
      '-threads',
      '1',
      '-filter_threads',
      '1',
      '-protocol_whitelist',
      'file,pipe',
      ...args
    )
    guard(status === 0, log.join('\n').slice(-420) || 'Cannot process this clip.')
    core.reset()
  }
  // The example is an original, silent moving test pattern.
  if (file) core.FS.writeFile('source', new Uint8Array(await file.arrayBuffer()))
  else {
    const raw = new Uint8Array(160 * 96 * 3 * 16)
    for (let i = 0; i < raw.length / 3; i++) {
      const x = i % 160,
        y = Math.floor(i / 160) % 96,
        t = Math.floor(i / 15360)
      const dot = (x - 20 - 8 * t) ** 2 + (y - 48) ** 2 < 260
      raw.set(dot ? [255, 184, 100] : [20, 50 + y, 75 + x / 2], 3 * i)
    }
    core.FS.writeFile('rgb', raw)
    exec([
      '-f',
      'rawvideo',
      '-pixel_format',
      'rgb24',
      '-video_size',
      '160x96',
      '-framerate',
      '8',
      '-i',
      'rgb',
      '-c:v',
      'png',
      '-f',
      'matroska',
      'source'
    ])
  }
  const frame = id === 'video-frame',
    gif = id === 'video-gif'
  const out = frame ? 'frame.png' : gif ? 'preview.gif' : 'clip.webm'
  const options = frame
    ? ['-frames:v', '1', '-vf', 'scale=min(1920\\,iw):-2']
    : gif
      ? ['-t', String(number(other, 0.05, 8, false)), '-vf', 'fps=10,scale=min(480\\,iw):-2']
      : [
          '-t',
          String(number(other, 0.05, 15, false)),
          '-vf',
          'fps=24,scale=min(960\\,iw):-2',
          '-c:v',
          'libvpx',
          '-deadline',
          'realtime',
          '-cpu-used',
          '8'
        ]
  exec([
    '-ss',
    String(number(text, 0, 86400, false)),
    '-i',
    'source',
    '-an',
    '-sn',
    ...options,
    '-threads',
    '1',
    out
  ])
  const data = core.FS.readFile(out)
  guard(
    data.length && data.length <= 32000000,
    'Choose a timestamp within the clip or use a shorter selection.'
  )
  return {
    value: out + ' · ' + data.length + ' bytes',
    downloads: [asset(out, data, frame ? 'image/png' : gif ? 'image/gif' : 'video/webm')]
  }
}
