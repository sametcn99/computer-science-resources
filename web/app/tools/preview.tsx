import type { Tool } from './registry'
export function Preview({ id, output }: { id: Tool; output: string }) {
  if (id === 'qr' && /^data:image\/(gif|svg\+xml);base64,/.test(output))
    return (
      <figure className="m-0 text-center">
        {/* biome-ignore lint/performance/noImgElement: A local worker creates this GIF without a network URL. */}
        <img
          src={output}
          alt="Generated QR code"
          className="max-w-full w-64 rounded-xl [image-rendering:pixelated]"
        />
        <figcaption className="text-(--soft) text-sm mt-3" data-output="">
          QR image ready
        </figcaption>
      </figure>
    )
  if (id.startsWith('image-') && /^data:image\/(png|jpeg|webp);base64,/.test(output))
    return (
      /* biome-ignore lint/performance/noImgElement: The worker produced this in-memory image. */
      <img
        src={output}
        alt="Processed result"
        className="block max-w-full mx-auto max-h-[45dvh] object-contain rounded-md"
      />
    )
  if (id === 'gradient' || id === 'css-stripes')
    return <div className="h-32 rounded-lg" style={{ backgroundImage: output }} />
  if (id === 'border' || id === 'shadow') {
    const css = output.split(': ')[1]?.slice(0, -1)
    return (
      <div className="flex justify-center p-8 bg-[#d4e8ee] rounded-xl">
        <div
          className="h-24 w-40 bg-[#328877]"
          style={{
            borderRadius: id === 'border' ? css : 16,
            boxShadow: id === 'shadow' ? css : undefined
          }}
        />
      </div>
    )
  }
  if (
    ![
      'color-gray',
      'hsv',
      'cmyk',
      'color-opacity',
      'color-random',
      'color-extract',
      'color-invert',
      'color-ramp',
      'composite',
      'readable',
      'image-colors',
      'palette',
      'contrast',
      'shades',
      'mix',
      'variables',
      'color'
    ].includes(id)
  )
    return null
  const colors = output.match(/#[a-f\d]{6}(?:[a-f\d]{2})?/gi)?.slice(0, 64) ?? []
  if (!colors.length) return null
  if (id === 'contrast')
    return (
      <div
        className="rounded-xl p-6 text-xl"
        style={{ color: colors[0], backgroundColor: colors[1] }}
      >
        Aa · Sample text
      </div>
    )
  return (
    <div className="flex h-24 rounded-xl overflow-hidden">
      {colors.map((color, i) => (
        <span
          className="flex-1"
          key={color + String(i)}
          title={color}
          style={{ backgroundColor: color }}
        />
      ))}
    </div>
  )
}
