import { asset, number, guard } from './helpers'
export function audio(core, exec, { text, other, id, mode }) {
  const duration = id === 'audio-eq' ? 30 : number(other, 0.05, 30, false)
  const fade = Math.min(duration / 3, 1)
  const filters = {
    'audio-denoise': 'afftdn',
    'audio-reverse': 'areverse',
    'audio-speed': 'atempo=' + mode,
    'audio-volume': 'volume=' + mode + 'dB',
    'audio-fade': [
      mode === 'Out' ? '' : 'afade=t=in:d=' + fade,
      mode === 'In' ? '' : 'afade=t=out:st=' + (duration - fade) + ':d=' + fade
    ]
      .filter(Boolean)
      .join(',')
  }
  if (id === 'audio-eq')
    filters[id] = (mode === 'High-pass' ? 'highpass' : 'lowpass') + '=f=' + number(other, 1, 20000)
  const preview = id === 'audio-wave' || id === 'audio-spectrum'
  const format = preview
    ? 'png'
    : id === 'audio-convert'
      ? mode.toLowerCase()
      : id === 'audio-compress'
        ? 'mp3'
        : 'wav'
  const out = 'audio.' + format
  const args = [
    '-ss',
    String(number(text, 0, 86400, false)),
    '-t',
    String(duration),
    '-i',
    'source',
    '-sn',
    '-dn',
    '-map_metadata',
    '-1'
  ]
  if (preview) {
    args.push(
      '-filter_complex',
      '[0:a:0]aformat=channel_layouts=mono,aresample=24000,' +
        (id === 'audio-wave'
          ? 'showwavespic=s=960x240:colors=0x49c5a5'
          : 'showspectrumpic=s=960x480:legend=0'),
      '-an',
      '-frames:v',
      '1'
    )
  } else {
    args.push(
      '-map',
      '0:a:0',
      '-vn',
      '-ac',
      mode === 'Mono' ? '1' : '2',
      '-ar',
      id === 'audio-rate' ? mode : '48000'
    )
    if (filters[id]) args.push('-af', filters[id])
    if (format === 'mp3')
      args.push('-c:a', 'libmp3lame', '-b:a', id === 'audio-compress' ? mode : '128k')
    if (format === 'opus') args.push('-c:a', 'libopus')
  }
  exec([...args, '-threads', '1', out])
  const data = core.FS.readFile(out)
  guard(
    data.length > 44 && data.length <= 32000000,
    'Use a shorter clip with a playable audio track.'
  )
  return {
    value: out + ' · ' + data.length + ' bytes',
    downloads: [
      asset(
        out,
        data,
        {
          mp3: 'audio/mpeg',
          opus: 'audio/ogg',
          png: 'image/png',
          flac: 'audio/flac',
          wav: 'audio/wav'
        }[format]
      )
    ]
  }
}
