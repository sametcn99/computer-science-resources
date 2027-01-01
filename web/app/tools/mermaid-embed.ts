import { strToU8, zlibSync } from 'fflate'

export const defaults = {
  title: 'Mermaid diagram',
  width: 600,
  height: 400,
  responsive: true,
  background: '#ffffff',
  initialZoom: 1,
  minZoom: 0.1,
  enableZoom: true,
  enablePan: true,
  enablePinch: true
}
export type Settings = typeof defaults
export function html(value: string) {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('"', '&quot;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
}
export function base64(bytes: Uint8Array) {
  let binary = ''
  for (let i = 0; i < bytes.length; i += 16384)
    binary += String.fromCharCode(...bytes.subarray(i, i + 16384))
  return btoa(binary)
}
// Mermaid Viewer's /iframe endpoint expects zlib-wrapped UTF-8 and unpadded base64url.
export function viewerURL(source: string, settings: Settings) {
  const url = new URL('https://mermaid.sametcc.me/iframe')
  url.searchParams.set(
    'diagram',
    base64(zlibSync(strToU8(source)))
      .replaceAll('+', '-')
      .replaceAll('/', '_')
      .replace(/=+$/, '')
  )
  for (const key of [
    'enableZoom',
    'enablePan',
    'enablePinch',
    'background',
    'initialZoom',
    'minZoom'
  ] as const) {
    if (settings[key] !== defaults[key]) url.searchParams.set(key, String(settings[key]))
  }
  return url.href
}
export function embed(
  settings: Settings,
  src: string,
  hosted: boolean,
  presentation?: { id: string; image: string }
) {
  const title = html(settings.title.trim() || defaults.title)
  const frameSource = hosted ? 'src="' + html(src) + '"' : 'sandbox="" srcdoc="' + html(src) + '"'
  const frame =
    '<iframe title="' +
    title +
    '" width="' +
    (settings.responsive ? '100%' : settings.width) +
    '" height="' +
    settings.height +
    '" style="border:0;max-width:100%" loading="lazy" referrerpolicy="no-referrer" ' +
    frameSource +
    '></iframe>'
  if (!presentation) return frame
  const label = 'Open in presentation mode'
  const style =
    'display:inline-flex;align-items:center;border:1px solid #405853;border-radius:10px;padding:10px 14px;background:#14211f;color:#b5f9e8;font:600 14px system-ui;cursor:pointer;text-decoration:none'
  let control: string
  if (hosted) {
    // PresentationClient reads the diagram, independently of the iframe gesture options.
    const target = new URL('https://mermaid.sametcc.me/presentation')
    target.searchParams.set('diagram', new URL(src).searchParams.get('diagram') ?? '')
    control =
      '<a href="' +
      html(target.href) +
      '" target="_blank" rel="noopener noreferrer" style="' +
      style +
      '">' +
      label +
      '</a>'
  } else {
    const id = html(presentation.id)
    control =
      '<button type="button" popovertarget="' +
      id +
      '" style="' +
      style +
      '">' +
      label +
      '</button>' +
      '<div popover="auto" id="' +
      id +
      '" aria-label="' +
      title +
      '" style="position:fixed;inset:0;width:100%;height:100%;margin:0;padding:0;border:0;background:' +
      settings.background +
      '">' +
      '<img alt="' +
      title +
      '" src="' +
      html(presentation.image) +
      '" style="box-sizing:border-box;width:100%;height:100%;object-fit:contain;padding:60px 4vw">' +
      '<button type="button" popovertarget="' +
      id +
      '" popovertargetaction="hide" style="' +
      style +
      ';position:absolute;top:12px;left:12px">Exit presentation</button></div>'
  }
  return (
    '<div style="display:grid;justify-items:end;gap:8px;max-width:100%;width:' +
    (settings.responsive ? '100%' : settings.width + 'px') +
    '">' +
    control +
    frame +
    '</div>'
  )
}
export function snapshot(settings: Settings, image: string) {
  return (
    '<!doctype html><html lang="en"><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src \'none\'; img-src data:; style-src \'unsafe-inline\'"><style>body{margin:0;background:' +
    settings.background +
    '}img{display:block;width:100%;height:100vh;object-fit:contain}</style><img alt="' +
    html(settings.title.trim() || defaults.title) +
    '" src="' +
    image +
    '"></html>'
  )
}
