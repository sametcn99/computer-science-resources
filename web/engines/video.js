import { audio } from './audio'
import createFFmpegCore from '@ffmpeg/core'
import { asset, guard, number } from './helpers'
export async function run({ file, id, base, text, other, mode }) {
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
  else if (id.startsWith('audio-')) {
    core.FS.writeFile('silence', new Uint8Array(96000))
    exec(['-f', 's16le', '-ar', '48000', '-ac', '1', '-i', 'silence', '-f', 'wav', 'source'])
  } else {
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
  if (id.startsWith('audio-')) return audio(core, exec, { text, other, id, mode })
  const sheet = id === 'video-contact',
    mp4 = id === 'video-mp4'
  const duration =
    id === 'video-frame'
      ? 0
      : number(other, 0.05, id === 'video-reverse' ? 4 : id === 'video-gif' ? 8 : 15, false)
  const filters = {
    'video-rotate':
      mode === '180°' ? 'vflip,hflip' : mode === '90°' ? 'transpose=clock' : 'transpose=cclock',
    'video-flip': mode === 'Horizontal' ? 'hflip' : 'vflip',
    'video-speed': 'setpts=(PTS-STARTPTS)/' + mode,
    'video-grayscale': 'hue=s=0',
    'video-reverse': 'reverse'
  }
  if (id === 'video-crop') {
    const [w, h] = mode.split(':').map(Number)
    filters[id] = 'crop=min(iw\\,ih*' + w + '/' + h + '):min(ih\\,iw*' + h + '/' + w + ')'
  }
  const width = id === 'video-size' ? mode : id === 'video-reverse' ? 480 : 960
  const fps = id === 'video-fps' ? mode : id === 'video-reverse' ? 12 : 24
  const vf = [
    'fps=' + fps,
    'scale=min(' +
      width +
      '\\,iw):min(960\\,ih):force_original_aspect_ratio=decrease:force_divisible_by=2',
    filters[id],
    'scale=trunc(iw/2)*2:trunc(ih/2)*2'
  ]
    .filter(Boolean)
    .join(',')
  const side = parseInt(mode, 10)
  const frame = id === 'video-frame' || sheet,
    gif = id === 'video-gif'
  const out = frame ? 'frame.png' : gif ? 'preview.gif' : mp4 ? 'clip.mp4' : 'clip.webm'
  const options = frame
    ? [
        '-frames:v',
        '1',
        '-vf',
        sheet
          ? 'fps=' +
            (side * side) / duration +
            ',scale=240:180:force_original_aspect_ratio=decrease,pad=240:180:(ow-iw)/2:(oh-ih)/2,tile=' +
            side +
            'x' +
            side
          : 'scale=min(1920\\,iw):-2'
      ]
    : gif
      ? ['-t', String(number(other, 0.05, 8, false)), '-vf', 'fps=10,scale=min(480\\,iw):-2']
      : [
          '-vf',
          vf,
          ...(mp4
            ? ['-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-preset', 'ultrafast']
            : ['-c:v', 'libvpx', '-deadline', 'realtime', '-cpu-used', '8']),
          ...(id === 'video-compress' ? ['-b:v', mode] : [])
        ]
  exec([
    '-ss',
    String(number(text, 0, 86400, false)),
    ...(duration ? ['-t', String(duration)] : []),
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
    downloads: [
      asset(out, data, frame ? 'image/png' : gif ? 'image/gif' : mp4 ? 'video/mp4' : 'video/webm')
    ]
  }
}
