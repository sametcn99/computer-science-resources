// Runs only in a disposable, opaque-origin frame. Its CSP forbids all network access.
import mermaid from 'mermaid'
import purify from 'dompurify'

function image(svg) {
  if (svg.length > 2500000) throw Error('The diagram is too large. Split it into smaller diagrams.')
  const root = purify.sanitize(svg, {
    USE_PROFILES: { svg: true, svgFilters: true },
    FORBID_TAGS: [
      'script',
      'foreignObject',
      'image',
      'a',
      'animate',
      'animateMotion',
      'animateTransform',
      'set',
      'use',
      'feImage'
    ],
    FORBID_ATTR: ['href', 'xlink:href', 'src', 'xml:base'],
    RETURN_DOM_FRAGMENT: true
  }).firstElementChild
  if (!(root instanceof SVGSVGElement))
    throw Error('Could not create an SVG. Try a simpler diagram.')
  // Allow local marker and gradient references only. Drop styles with indirect resource loads.
  const unsafe = /@import|@font-face|image-set\s*\(|\\|url\s*\(\s*(?!#)/i
  for (const style of root.querySelectorAll('style'))
    if (unsafe.test(style.textContent)) style.remove()
  for (const element of [root, ...root.querySelectorAll('*')]) {
    for (const attr of [...element.attributes]) {
      if (unsafe.test(attr.value)) element.removeAttributeNode(attr)
    }
  }
  const { width, height } = root.viewBox.baseVal
  if (!(width > 0 && height > 0 && width < 50000 && height < 50000))
    throw Error('The diagram has no usable bounds.')
  root.style.removeProperty('max-width')
  root.setAttribute('width', String(Math.ceil(width)))
  root.setAttribute('height', String(Math.ceil(height)))
  return new XMLSerializer().serializeToString(root)
}
window.addEventListener(
  'message',
  async (event) => {
    if (event.source !== window.parent || !event.ports[0]) return
    const port = event.ports[0]
    const { source, theme } = event.data
    try {
      if (
        !source ||
        source.length > 32000 ||
        !['default', 'dark', 'forest', 'neutral'].includes(theme)
      )
        throw Error('Choose a theme and enter up to 32,000 characters.')
      if (/^\s*---|%%\s*\{|^\s*(?:click|link)\s|@import|url\s*\(/im.test(source))
        throw Error('Remove configuration blocks, links and external resources before rendering.')
      mermaid.initialize({
        startOnLoad: false,
        theme,
        securityLevel: 'strict',
        htmlLabels: false,
        flowchart: { htmlLabels: false },
        fontFamily: 'Arial, sans-serif',
        maxTextSize: 32000,
        maxEdges: 350,
        suppressErrorRendering: true
      })
      const { svg } = await mermaid.render('diagram', source)
      port.postMessage({ svg: image(svg) })
    } catch (error) {
      port.postMessage({ error: String(error.message || error).slice(0, 550) })
    } finally {
      port.close()
    }
  },
  { once: true }
)
