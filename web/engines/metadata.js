import exifr from 'exifr'
import { guard, picture, asset, number, png, json } from './helpers'
export async function run({ id, files, file, text, mode }) {
  const ctx = await picture(file),
    { width, height } = ctx.canvas
  const name = text.replace(/[^\w-]+/g, '_').slice(0, 60) || 'picture'
  if (id === 'image-exif') {
    const data = file
      ? await exifr.parse(
          await file.arrayBuffer(),
          mode === 'GPS'
            ? {
                pick: [
                  'latitude',
                  'longitude',
                  'GPSLatitude',
                  'GPSLongitude',
                  'GPSLatitudeRef',
                  'GPSLongitudeRef'
                ]
              }
            : mode === 'EXIF'
              ? true
              : { xmp: true, iptc: true, exif: false, tiff: false }
        )
      : null
    const value = json({ width, height, metadata: data ?? 'No matching tags.' })
    return { value, downloads: [asset(name + '.json', value, 'application/json')] }
  }
  if (id === 'image-strip') {
    const blob = await ctx.canvas.convertToBlob({
      type: 'image/' + mode.toLowerCase(),
      quality: 0.94
    })
    guard(blob.type === 'image/' + mode.toLowerCase(), 'Format unavailable in this browser.')
    return {
      value: width + ' × ' + height + ' px · Re-encoded from pixels',
      downloads: [{ name: name + '.' + mode.toLowerCase(), blob }]
    }
  }
  guard(files.length === 0 || files.length === 2, 'Select two files together.')
  const right = await picture(files[1], 'JS')
  guard(
    width === right.canvas.width && height === right.canvas.height,
    'Use equal image dimensions.'
  )
  const a = ctx.getImageData(0, 0, width, height),
    b = right.getImageData(0, 0, width, height)
  const tolerance = number(text, 0, 255)
  let diff = 0
  for (let i = 0; i < a.data.length; i += 4) {
    let changed = false
    for (let j = i; j < i + 4; j++) if (Math.abs(a.data[j] - b.data[j]) > tolerance) changed = true
    if (changed) diff++
    a.data.set(changed ? [255, 118, 85, 255] : [21, 43, 52, 255], i)
  }
  ctx.putImageData(a, 0, 0)
  return {
    value: diff + ' changed pixels · ' + ((diff * 100) / (width * height)).toFixed(3) + '%',
    downloads: [asset('difference.png', await png(ctx), 'image/png')]
  }
}
