import type { Config } from './config'
import type { extraTools } from './extra-registry'
export const extraConfig: Record<(typeof extraTools)[number][0], Config> = {
  'image-blur': {
    label: 'Radius in pixels (1–30)',
    example: '5',
    file: 'image',
    button: 'Apply effect',
    engine: 'photon'
  },
  'image-sharpen': {
    label: 'Output name',
    example: 'photo',
    file: 'image',
    button: 'Apply effect',
    engine: 'photon'
  },
  'image-denoise': {
    label: 'Output name',
    example: 'photo',
    file: 'image',
    button: 'Apply effect',
    engine: 'photon'
  },
  'image-edge': {
    label: 'Output name',
    example: 'photo',
    file: 'image',
    button: 'Apply effect',
    modes: ['Sobel', 'Horizontal', 'Vertical', 'Laplace', 'Prewitt'],
    engine: 'photon'
  },
  'image-lines': {
    label: 'Output name',
    example: 'photo',
    file: 'image',
    button: 'Apply effect',
    modes: ['Horizontal', 'Vertical', '45°', '135°'],
    engine: 'photon'
  },
  'image-emboss': {
    label: 'Output name',
    example: 'photo',
    file: 'image',
    button: 'Apply effect',
    engine: 'photon'
  },
  'image-channels': {
    label: 'Channel offsets from −255 to 255',
    example: '30 0 -25',
    file: 'image',
    button: 'Apply effect',
    engine: 'photon'
  },
  'image-swap': {
    label: 'Output name',
    example: 'photo',
    file: 'image',
    button: 'Apply effect',
    modes: ['Red ↔ blue', 'Red ↔ green', 'Green ↔ blue'],
    engine: 'photon'
  },
  'image-channel': {
    label: 'Output name',
    example: 'photo',
    file: 'image',
    button: 'Apply effect',
    modes: ['Red', 'Green', 'Blue'],
    engine: 'photon'
  },
  'image-shift': {
    label: 'Pixel offset',
    example: '8',
    file: 'image',
    button: 'Apply effect',
    modes: ['Red', 'Green', 'Blue'],
    engine: 'photon'
  },
  'image-gamma': {
    label: 'Red, green and blue gamma (0.1–5)',
    example: '1.5 1.3 1.1',
    file: 'image',
    button: 'Apply effect',
    engine: 'photon'
  },
  'image-hue': {
    label: 'Degrees from 0 to 360',
    example: '120',
    file: 'image',
    button: 'Apply effect',
    modes: ['HSL', 'HSV', 'LCh'],
    engine: 'photon'
  },
  'image-contrast': {
    label: 'Change from −100 to 100',
    example: '30',
    file: 'image',
    button: 'Apply effect',
    engine: 'photon'
  },
  'image-brightness': {
    label: 'Change from −100 to 100',
    example: '30',
    file: 'image',
    button: 'Apply effect',
    engine: 'photon'
  },
  'image-saturation': {
    label: 'Change from −100 to 100',
    example: '30',
    file: 'image',
    button: 'Apply effect',
    engine: 'photon'
  },
  'image-lightness': {
    label: 'Change from −100 to 100',
    example: '30',
    file: 'image',
    button: 'Apply effect',
    engine: 'photon'
  },
  'image-normalize': {
    label: 'Output name',
    example: 'photo',
    file: 'image',
    button: 'Apply effect',
    engine: 'photon'
  },
  'image-dither': {
    label: 'Color depth in bits (1–7)',
    example: '2',
    file: 'image',
    button: 'Apply effect',
    engine: 'photon'
  },
  'image-posterize': {
    label: 'Levels (2–255)',
    example: '6',
    file: 'image',
    button: 'Apply effect',
    engine: 'photon'
  },
  'image-duotone': {
    label: 'Two HEX colors',
    example: '#152436 #ffd492',
    file: 'image',
    button: 'Apply effect',
    engine: 'photon'
  },
  'image-halftone': {
    label: 'Output name',
    example: 'photo',
    file: 'image',
    button: 'Apply effect',
    engine: 'photon'
  },
  'image-solarize': {
    label: 'Output name',
    example: 'photo',
    file: 'image',
    button: 'Apply effect',
    engine: 'photon'
  },
  'image-film': {
    label: 'Output name',
    example: 'photo',
    file: 'image',
    button: 'Apply effect',
    modes: ['Golden', 'Lofi', 'Cali', 'Dramatic', 'Firenze', 'Obsidian', 'Pastel pink'],
    engine: 'photon'
  },
  'image-stripes': {
    label: 'Number of stripes',
    example: '5',
    file: 'image',
    button: 'Apply effect',
    modes: ['Horizontal', 'Vertical'],
    engine: 'photon'
  },
  'image-shear': {
    label: 'Shear factor (−1 to 1)',
    example: '0.25',
    file: 'image',
    button: 'Apply effect',
    modes: ['Horizontal', 'Vertical'],
    engine: 'photon'
  },
  'image-seams': {
    label: 'Columns to remove (1–60)',
    example: '20',
    file: 'image',
    button: 'Apply effect',
    note: 'Use up to one megapixel. This can take a few seconds.',
    engine: 'photon'
  },
  'image-watermark': {
    label: 'Caption (printable ASCII)',
    example: 'CSBuddy',
    file: 'image',
    button: 'Apply effect',
    other: 'Font size in pixels',
    second: '32',
    modes: ['Outlined', 'Plain'],
    engine: 'photon'
  },
  'image-oil': {
    label: 'Radius (1–5)',
    example: '2',
    file: 'image',
    button: 'Apply effect',
    engine: 'photon'
  },
  jxl: {
    label: 'Quality (1–100)',
    example: '82',
    file: 'image',
    button: 'Encode',
    modes: ['Lossy', 'Lossless'],
    engine: 'jxl'
  },
  qoi: { label: 'Output name', example: 'logo', file: 'image', button: 'Encode', engine: 'qoi' },
  'svg-png': {
    label: 'SVG source',
    example:
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 80"><rect width="120" height="80" rx="12" fill="#183839"/><circle cx="60" cy="40" r="26" fill="#7ce6c2"/></svg>',
    button: 'Render',
    note: 'Use self-contained SVG shapes and text. The included font is Libertinus Serif.',
    other: 'Width (1–4096 px)',
    second: '640',
    modes: ['Transparent', 'White', 'Black'],
    engine: 'raster'
  },
  'svg-density': {
    label: 'SVG source',
    example:
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 80"><rect width="120" height="80" rx="12" fill="#183839"/><circle cx="60" cy="40" r="26" fill="#7ce6c2"/></svg>',
    button: 'Render',
    note: 'Use self-contained SVG shapes and text. The included font is Libertinus Serif.',
    other: 'Base width in CSS pixels',
    second: '160',
    engine: 'raster'
  },
  'svg-bounds': {
    label: 'SVG source',
    example:
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 80"><rect width="120" height="80" rx="12" fill="#183839"/><circle cx="60" cy="40" r="26" fill="#7ce6c2"/></svg>',
    button: 'Render',
    note: 'Use self-contained SVG shapes and text. The included font is Libertinus Serif.',
    engine: 'raster'
  },
  'image-exif': {
    label: 'Output name',
    example: 'picture',
    file: 'image',
    button: 'Inspect',
    modes: ['EXIF', 'IPTC and XMP', 'GPS'],
    note: 'Metadata may include location. Check it before sharing.',
    engine: 'metadata'
  },
  'image-strip': {
    label: 'Output name',
    example: 'picture',
    file: 'image',
    button: 'Re-encode',
    modes: ['PNG', 'JPEG', 'WebP'],
    engine: 'metadata'
  },
  'image-diff': {
    label: 'Channel tolerance (0–255)',
    example: '5',
    file: 'image',
    button: 'Compare',
    multiple: true,
    note: 'Choose two images of the same size.',
    engine: 'metadata'
  },
  'pdf-text': {
    file: 'pdf',
    label: 'Pages (up to 12, e.g. 1-3,5)',
    example: '1',
    button: 'Read PDF',
    engine: 'pdf'
  },
  'pdf-search': {
    file: 'pdf',
    label: 'Pages (up to 12, e.g. 1-3,5)',
    example: '1',
    button: 'Read PDF',
    other: 'Literal search term',
    second: 'hello',
    modes: ['Ignore case', 'Exact case'],
    engine: 'pdf'
  },
  'pdf-info': {
    file: 'pdf',
    label: 'Pages (up to 12, e.g. 1-3,5)',
    example: '1',
    button: 'Read PDF',
    engine: 'pdf'
  },
  'pdf-jpeg': {
    file: 'pdf',
    label: 'Pages (up to 12, e.g. 1-3,5)',
    example: '1',
    button: 'Render pages',
    other: 'Scale (0.25–3)',
    second: '1.5',
    engine: 'pdf'
  },
  'pdf-webp': {
    file: 'pdf',
    label: 'Pages (up to 12, e.g. 1-3,5)',
    example: '1',
    button: 'Render pages',
    other: 'Scale (0.25–3)',
    second: '1.5',
    engine: 'pdf'
  },
  'pdf-merge': {
    file: 'pdf',
    label: 'Title of merged document',
    example: 'Collected notes',
    button: 'Create PDF',
    note: 'Use unencrypted documents. Page edits can affect forms, bookmarks and signatures.',
    multiple: true,
    engine: 'documents'
  },
  'pdf-split': {
    file: 'pdf',
    label: 'Pages in output order (e.g. 3,1-2 or all)',
    example: 'all',
    button: 'Create PDF',
    note: 'Use unencrypted documents. Page edits can affect forms, bookmarks and signatures.',
    modes: ['ZIP', 'Separate files'],
    engine: 'documents'
  },
  'pdf-extract': {
    file: 'pdf',
    label: 'Pages in output order (e.g. 3,1-2 or all)',
    example: '2,1',
    button: 'Create PDF',
    note: 'Use unencrypted documents. Page edits can affect forms, bookmarks and signatures.',
    engine: 'documents'
  },
  'pdf-remove': {
    file: 'pdf',
    label: 'Pages to remove',
    example: '1',
    button: 'Create PDF',
    note: 'Use unencrypted documents. Page edits can affect forms, bookmarks and signatures.',
    engine: 'documents'
  },
  'pdf-rotate': {
    file: 'pdf',
    label: 'Pages in output order (e.g. 3,1-2 or all)',
    example: 'all',
    button: 'Create PDF',
    note: 'Use unencrypted documents. Page edits can affect forms, bookmarks and signatures.',
    modes: ['90°', '180°', '270°'],
    engine: 'documents'
  },
  'pdf-number': {
    file: 'pdf',
    label: 'Starting number',
    example: '1',
    button: 'Create PDF',
    note: 'Use unencrypted documents. Page edits can affect forms, bookmarks and signatures.',
    modes: ['Page and total', 'Page only'],
    engine: 'documents'
  },
  'pdf-watermark': {
    file: 'pdf',
    label: 'Watermark (printable ASCII)',
    example: 'DRAFT',
    button: 'Create PDF',
    note: 'Use unencrypted documents. Page edits can affect forms, bookmarks and signatures.',
    engine: 'documents'
  },
  'pdf-crop': {
    file: 'pdf',
    label: 'Margin in points',
    example: '12',
    button: 'Create PDF',
    note: 'Cropping hides content outside the box. The original content remains recoverable.',
    engine: 'documents'
  },
  'pdf-metadata': {
    file: 'pdf',
    label: 'New title (Update only)',
    example: 'Course notes',
    button: 'Process PDF',
    note: 'Use unencrypted documents. Page edits can affect forms, bookmarks and signatures.',
    modes: ['Inspect', 'Update'],
    other: 'New author',
    second: 'CSBuddy',
    engine: 'documents'
  },
  'pdf-forms': {
    file: 'pdf',
    label: 'Field name contains (* for all)',
    example: '*',
    button: 'List fields',
    note: 'Use unencrypted documents. Page edits can affect forms, bookmarks and signatures.',
    engine: 'documents'
  },
  'pdf-flatten': {
    file: 'pdf',
    label: 'Document title',
    example: 'Form copy',
    button: 'Create PDF',
    note: 'Use unencrypted documents. Page edits can affect forms, bookmarks and signatures.',
    engine: 'documents'
  },
  'pdf-blank': {
    label: 'Number of pages (1–100)',
    example: '2',
    button: 'Create PDF',
    note: 'Paper sizes use portrait orientation.',
    modes: ['A4', 'Letter', 'A5', 'Legal'],
    engine: 'documents'
  },
  'images-pdf': {
    file: 'image',
    label: 'Document title',
    example: 'Design samples',
    button: 'Create PDF',
    note: 'Choose up to eight images in page order.',
    multiple: true,
    modes: ['Image size', 'A4', 'Letter'],
    engine: 'documents'
  },
  'hash-multi': {
    file: 'any',
    label: 'Text or a local file',
    example: 'abc',
    button: 'Calculate',
    engine: 'checksums'
  },
  'hash-verify': {
    file: 'any',
    label: 'Text or a local file',
    example: 'abc',
    button: 'Verify',
    modes: [
      'SHA-256',
      'SHA-384',
      'SHA-512',
      'SHA3-256',
      'SHA3-512',
      'BLAKE3',
      'BLAKE2b',
      'BLAKE2s',
      'XXH3',
      'XXH128',
      'CRC64'
    ],
    other: 'Expected checksum',
    second: 'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad',
    engine: 'checksums'
  },
  'hash-blake': {
    file: 'any',
    label: 'Text or a local file',
    example: 'abc',
    button: 'Calculate',
    modes: ['BLAKE3', 'BLAKE2b', 'BLAKE2s'],
    engine: 'checksums'
  },
  'hash-sha3': {
    file: 'any',
    label: 'Text or a local file',
    example: 'abc',
    button: 'Calculate',
    modes: ['SHA3-256', 'SHA3-512', 'SHA3-224', 'SHA3-384'],
    engine: 'checksums'
  },
  'hash-xx': {
    file: 'any',
    label: 'Text or a local file',
    example: 'abc',
    button: 'Calculate',
    modes: ['XXH3', 'XXH128', 'XXH32', 'XXH64'],
    engine: 'checksums'
  },
  'hash-sri': {
    file: 'any',
    label: 'Text or a local file',
    example: 'abc',
    button: 'Calculate',
    modes: ['SHA-256', 'SHA-384', 'SHA-512'],
    engine: 'checksums'
  },
  'hash-manifest': {
    file: 'any',
    label: 'Text or a local file',
    example: 'abc',
    button: 'Calculate',
    modes: [
      'SHA-256',
      'SHA-384',
      'SHA-512',
      'SHA3-256',
      'SHA3-512',
      'BLAKE3',
      'BLAKE2b',
      'BLAKE2s',
      'XXH3',
      'XXH128',
      'CRC64'
    ],
    multiple: true,
    engine: 'checksums'
  },
  'file-duplicates': {
    file: 'any',
    label: 'Text or a local file',
    example: 'abc',
    button: 'Find duplicates',
    multiple: true,
    engine: 'checksums'
  },
  'hash-chunks': {
    file: 'any',
    label: 'Text or a local file',
    example: 'A short example of chunked content.',
    button: 'Calculate',
    other: 'Chunk size in bytes',
    second: '1024',
    modes: [
      'SHA-256',
      'SHA-384',
      'SHA-512',
      'SHA3-256',
      'SHA3-512',
      'BLAKE3',
      'BLAKE2b',
      'BLAKE2s',
      'XXH3',
      'XXH128',
      'CRC64'
    ],
    engine: 'checksums'
  },
  brotli: {
    label: 'Text or a local file',
    example: 'hello world\nhello world\nhello world\nhello world\nhello world\nhello world\n',
    button: 'Compress',
    file: 'any',
    other: 'Quality (0–9)',
    second: '5',
    engine: 'brotli'
  },
  unbrotli: {
    label: 'Output name',
    example: 'restored.bin',
    button: 'Restore',
    file: 'br',
    engine: 'brotli'
  },
  'brotli-budget': {
    label: 'Text or a local file',
    example: 'hello world\nhello world\nhello world\nhello world\nhello world\nhello world\n',
    button: 'Compare',
    file: 'any',
    other: 'Quality (0–9)',
    second: '5',
    engine: 'brotli'
  },
  jq: {
    label: 'JSON or JSON Lines',
    example: '[{"name":"Ada","score":92},{"name":"Lin","score":74},{"name":"Deniz","score":83}]',
    button: 'Run jq',
    other: 'jq expression',
    second: 'map(select(.score >= 80) | .name)',
    modes: ['Pretty', 'Compact', 'Raw strings', 'Slurp'],
    engine: 'jq'
  },
  'ndjson-group': {
    label: 'JSON Lines',
    example: '{"team":"blue","n":2}\n{"team":"red","n":4}\n{"team":"blue","n":1}',
    button: 'Group',
    other: 'Group field',
    second: 'team',
    engine: 'jq'
  },
  'json-walk': {
    label: 'JSON or JSON Lines',
    example: '[{"name":"Ada","score":92},{"name":"Lin","score":74},{"name":"Deniz","score":83}]',
    button: 'Run jq',
    other: 'jq expression for each leaf',
    second: 'if type == "string" then ascii_upcase else . end',
    engine: 'jq'
  },
  'json-leaves': {
    label: 'JSON or JSON Lines',
    example: '[{"name":"Ada","score":92},{"name":"Lin","score":74},{"name":"Deniz","score":83}]',
    button: 'Export',
    engine: 'jq'
  },
  'json-path': {
    label: 'JSON',
    example: '[{"name":"Ada","score":92},{"name":"Lin","score":74},{"name":"Deniz","score":83}]',
    button: 'Run',
    other: 'JSONPath expression',
    second: '$[?@.score >= 80].name',
    engine: 'explorer'
  },
  jmespath: {
    label: 'JSON',
    example: '[{"name":"Ada","score":92},{"name":"Lin","score":74},{"name":"Deniz","score":83}]',
    button: 'Run',
    other: 'JMESPath expression',
    second: '[?score >= `80`].name',
    engine: 'explorer'
  },
  'json-validate': {
    label: 'JSON',
    example: '[{"name":"Ada","score":92},{"name":"Lin","score":74},{"name":"Deniz","score":83}]',
    button: 'Validate',
    other: 'JSON Schema',
    second: '{"type":"array","items":{"type":"object","required":["name","score"]}}',
    modes: ['2020-12', '2019-09', '7', '4'],
    note: 'Use self-contained schemas. External references are never fetched.',
    engine: 'explorer'
  },
  msgpack: {
    label: 'JSON or hexadecimal bytes',
    example: '[{"name":"Ada","score":92},{"name":"Lin","score":74},{"name":"Deniz","score":83}]',
    button: 'Convert',
    modes: ['Encode', 'Decode'],
    engine: 'explorer'
  },
  cbor: {
    label: 'JSON or hexadecimal bytes',
    example: '[{"name":"Ada","score":92},{"name":"Lin","score":74},{"name":"Deniz","score":83}]',
    button: 'Convert',
    modes: ['Encode', 'Decode'],
    engine: 'explorer'
  },
  'color-spaces': {
    label: 'CSS colors, one per line',
    example: '#77dfc5\n#1b2330\n#ffc188\n#c6a3ff',
    button: 'Convert',
    modes: ['OKLCH', 'OKLab', 'Lab', 'LCh', 'P3', 'RGB', 'HWB', 'HEX'],
    engine: 'colours'
  },
  'color-distance': {
    label: 'First CSS color',
    example: '#2a927f',
    button: 'Compare',
    other: 'Second CSS color',
    second: '#297970',
    engine: 'colours'
  },
  'color-name': {
    label: 'CSS colors, one per line',
    example: '#77dfc5\n#1b2330\n#ffc188\n#c6a3ff',
    button: 'Convert',
    engine: 'colours'
  },
  'color-gamut': {
    label: 'CSS colors, one per line',
    example: 'oklch(70% 0.23 150)\n#234567',
    button: 'Convert',
    engine: 'colours'
  },
  'color-blind': {
    label: 'CSS colors, one per line',
    example: '#77dfc5\n#1b2330\n#ffc188\n#c6a3ff',
    button: 'Convert',
    modes: ['Protanopia', 'Deuteranopia', 'Tritanopia', 'Achromatopsia'],
    engine: 'colours'
  },
  'color-matrix': {
    label: 'CSS colors, one per line',
    example: '#77dfc5\n#1b2330\n#ffc188\n#c6a3ff',
    button: 'Compare',
    note: 'Opaque colors only. Contrast uses sRGB.',
    engine: 'colours'
  },
  'color-sort': {
    label: 'CSS colors, one per line',
    example: '#77dfc5\n#1b2330\n#ffc188\n#c6a3ff',
    button: 'Sort',
    modes: ['Hue', 'Chroma', 'Lightness'],
    engine: 'colours'
  },
  'palette-svg': {
    label: 'CSS colors, one per line',
    example: '#77dfc5\n#1b2330\n#ffc188\n#c6a3ff',
    button: 'Create SVG',
    engine: 'colours'
  },
  'palette-tokens': {
    label: 'CSS colors, one per line',
    example: '#77dfc5\n#1b2330\n#ffc188\n#c6a3ff',
    button: 'Convert',
    modes: ['Tailwind v4', 'Sass', 'JSON'],
    other: 'Token prefix',
    second: 'brand',
    engine: 'colours'
  },
  'color-rgb565': {
    label: 'CSS colors, one per line',
    example: '#77dfc5\n#1b2330\n#ffc188\n#c6a3ff',
    button: 'Convert',
    modes: ['CSS to RGB565', 'RGB565 to CSS'],
    engine: 'colours'
  },
  'color-ansi': {
    label: 'CSS colors, one per line',
    example: '#77dfc5\n#1b2330\n#ffc188\n#c6a3ff',
    button: 'Convert',
    engine: 'colours'
  },
  'color-mix-css': {
    label: 'CSS colors, one per line',
    example: '#64e6c9\n#2456aa',
    button: 'Convert',
    modes: ['OKLab', 'LCh', 'RGB'],
    other: 'First color share (%)',
    second: '65',
    engine: 'colours'
  },
  'color-blend': {
    label: 'Base and layer colors on separate lines',
    example: '#86cdd8\n#873547',
    button: 'Convert',
    modes: ['Multiply', 'Screen', 'Overlay', 'Darken', 'Lighten', 'Difference', 'Exclusion'],
    engine: 'colours'
  },
  'zip-create': {
    file: 'any',
    label: 'Text or a local file',
    example: 'Local files stay here.\nLocal files stay here.\nLocal files stay here.\n',
    button: 'Create',
    multiple: true,
    modes: ['Compress', 'Store'],
    engine: 'bundles'
  },
  'file-split': {
    file: 'any',
    label: 'Text or a local file',
    example: 'Local files stay here.\nLocal files stay here.\nLocal files stay here.\n',
    button: 'Create',
    other: 'Part size in bytes',
    second: '24',
    engine: 'bundles'
  },
  'file-join': {
    file: 'any',
    label: 'Text or a local file',
    example: 'Local files stay here.\nLocal files stay here.\nLocal files stay here.\n',
    button: 'Create',
    multiple: true,
    modes: ['No separator', 'Line feed'],
    engine: 'bundles'
  },
  'file-slice': {
    file: 'any',
    label: 'Text or a local file',
    example: 'Local files stay here.\nLocal files stay here.\nLocal files stay here.\n',
    button: 'Create',
    other: 'Start and length',
    second: '2 12',
    engine: 'bundles'
  },
  'file-patch': {
    file: 'any',
    label: 'Text or a local file',
    example: 'Local files stay here.\nLocal files stay here.\nLocal files stay here.\n',
    button: 'Create',
    other: 'Offset, then hex bytes',
    second: '0 43 53',
    engine: 'bundles'
  },
  'file-compare': {
    file: 'any',
    label: 'Text or a local file',
    example: 'Local files stay here.\nLocal files stay here.\nLocal files stay here.\n',
    button: 'Compare',
    multiple: true,
    note: 'Choose two files. The preview lists the first 1,000 differences.',
    engine: 'bundles'
  },
  'file-array': {
    file: 'any',
    label: 'Text or a local file',
    example: 'Local files stay here.\nLocal files stay here.\nLocal files stay here.\n',
    button: 'Create',
    modes: ['JavaScript', 'C', 'Rust', 'Python'],
    engine: 'bundles'
  },
  'hex-file': {
    label: 'Hexadecimal byte pairs',
    example: '43 53 42 75 64 64 79',
    button: 'Create',
    engine: 'bundles'
  },
  charset: {
    file: 'any',
    label: 'Text or a local file',
    example: 'Local files stay here.\nLocal files stay here.\nLocal files stay here.\n',
    button: 'Decode',
    modes: [
      'UTF-8',
      'UTF-16LE',
      'UTF-16BE',
      'windows-1252',
      'windows-1254',
      'Shift_JIS',
      'gb18030',
      'Big5',
      'EUC-KR',
      'KOI8-R',
      'ISO-8859-2',
      'ISO-8859-7',
      'ISO-8859-8',
      'ISO-8859-15'
    ],
    engine: 'bundles'
  },
  'file-search': {
    file: 'any',
    label: 'Text or a local file',
    example: 'Local files stay here.\nLocal files stay here.\nLocal files stay here.\n',
    button: 'Search',
    modes: ['UTF-8', 'Hex'],
    other: 'Search for',
    second: 'files',
    engine: 'bundles'
  },
  'gzip-open': {
    file: 'gzip',
    label: 'Output name',
    example: 'restored.bin',
    button: 'Decompress',
    engine: 'bundles'
  },
  'video-size': {
    label: 'Start time in seconds',
    example: '0',
    file: 'video',
    button: 'Export WebM',
    other: 'Duration (0.05–15 seconds)',
    second: '1.5',
    modes: ['320', '480', '640', '960', '1280'],
    engine: 'video'
  },
  'video-crop': {
    label: 'Start time in seconds',
    example: '0',
    file: 'video',
    button: 'Export WebM',
    other: 'Duration (0.05–15 seconds)',
    second: '1.5',
    modes: ['1:1', '16:9', '9:16', '4:3'],
    engine: 'video'
  },
  'video-rotate': {
    label: 'Start time in seconds',
    example: '0',
    file: 'video',
    button: 'Export WebM',
    other: 'Duration (0.05–15 seconds)',
    second: '1.5',
    modes: ['90°', '180°', '270°'],
    engine: 'video'
  },
  'video-flip': {
    label: 'Start time in seconds',
    example: '0',
    file: 'video',
    button: 'Export WebM',
    other: 'Duration (0.05–15 seconds)',
    second: '1.5',
    modes: ['Horizontal', 'Vertical'],
    engine: 'video'
  },
  'video-speed': {
    label: 'Start time in seconds',
    example: '0',
    file: 'video',
    button: 'Export WebM',
    other: 'Duration (0.05–15 seconds)',
    second: '1.5',
    modes: ['2', '1.5', '0.75', '0.5'],
    engine: 'video'
  },
  'video-fps': {
    label: 'Start time in seconds',
    example: '0',
    file: 'video',
    button: 'Export WebM',
    other: 'Duration (0.05–15 seconds)',
    second: '1.5',
    modes: ['12', '15', '24', '25', '30'],
    engine: 'video'
  },
  'video-reverse': {
    label: 'Start time in seconds',
    example: '0',
    file: 'video',
    button: 'Export WebM',
    other: 'Duration (0.05–4 seconds)',
    second: '1',
    engine: 'video'
  },
  'video-grayscale': {
    label: 'Start time in seconds',
    example: '0',
    file: 'video',
    button: 'Export WebM',
    other: 'Duration (0.05–15 seconds)',
    second: '1.5',
    engine: 'video'
  },
  'video-compress': {
    label: 'Start time in seconds',
    example: '0',
    file: 'video',
    button: 'Export WebM',
    other: 'Duration (0.05–15 seconds)',
    second: '1.5',
    modes: ['250k', '500k', '1000k', '1500k'],
    engine: 'video'
  },
  'video-contact': {
    label: 'Start time in seconds',
    example: '0',
    file: 'video',
    button: 'Create sheet',
    other: 'Duration (0.05–15 seconds)',
    second: '1.5',
    modes: ['2×2', '3×3', '4×4'],
    engine: 'video'
  },
  'video-mp4': {
    label: 'Start time in seconds',
    example: '0',
    file: 'video',
    button: 'Export MP4',
    other: 'Duration (0.05–15 seconds)',
    second: '1.5',
    engine: 'video'
  },
  'gif-video': {
    label: 'Start time in seconds',
    example: '0',
    file: 'animation',
    button: 'Export WebM',
    other: 'Duration (0.05–15 seconds)',
    second: '1.5',
    note: 'Output is silent. Choose one animation or try the built-in motion test.',
    engine: 'video'
  },
  'audio-convert': {
    label: 'Start time in seconds',
    example: '0',
    file: 'audio',
    button: 'Process audio',
    other: 'Duration (0.05–30 seconds)',
    second: '1',
    note: 'Choose a local audio or video file. The built-in example contains one second of silence.',
    modes: ['MP3', 'WAV', 'FLAC', 'Opus'],
    engine: 'video'
  },
  'audio-trim': {
    label: 'Start time in seconds',
    example: '0',
    file: 'audio',
    button: 'Process audio',
    other: 'Duration (0.05–30 seconds)',
    second: '1',
    note: 'Choose a local audio or video file. The built-in example contains one second of silence.',
    engine: 'video'
  },
  'audio-speed': {
    label: 'Start time in seconds',
    example: '0',
    file: 'audio',
    button: 'Process audio',
    other: 'Duration (0.05–30 seconds)',
    second: '1',
    note: 'Choose a local audio or video file. The built-in example contains one second of silence.',
    modes: ['1.5', '2', '0.75', '0.5'],
    engine: 'video'
  },
  'audio-volume': {
    label: 'Start time in seconds',
    example: '0',
    file: 'audio',
    button: 'Process audio',
    other: 'Duration (0.05–30 seconds)',
    second: '1',
    note: 'Choose a local audio or video file. The built-in example contains one second of silence.',
    modes: ['-6', '-12', '-3', '3', '6'],
    engine: 'video'
  },
  'audio-channels': {
    label: 'Start time in seconds',
    example: '0',
    file: 'audio',
    button: 'Process audio',
    other: 'Duration (0.05–30 seconds)',
    second: '1',
    note: 'Choose a local audio or video file. The built-in example contains one second of silence.',
    modes: ['Mono', 'Stereo'],
    engine: 'video'
  },
  'audio-rate': {
    label: 'Start time in seconds',
    example: '0',
    file: 'audio',
    button: 'Process audio',
    other: 'Duration (0.05–30 seconds)',
    second: '1',
    note: 'Choose a local audio or video file. The built-in example contains one second of silence.',
    modes: ['16000', '8000', '22050', '44100', '48000'],
    engine: 'video'
  },
  'audio-denoise': {
    label: 'Start time in seconds',
    example: '0',
    file: 'audio',
    button: 'Process audio',
    other: 'Duration (0.05–30 seconds)',
    second: '1',
    note: 'Choose a local audio or video file. The built-in example contains one second of silence.',
    engine: 'video'
  },
  'audio-fade': {
    label: 'Start time in seconds',
    example: '0',
    file: 'audio',
    button: 'Process audio',
    other: 'Duration (0.05–30 seconds)',
    second: '1',
    note: 'Choose a local audio or video file. The built-in example contains one second of silence.',
    modes: ['In and out', 'In', 'Out'],
    engine: 'video'
  },
  'audio-reverse': {
    label: 'Start time in seconds',
    example: '0',
    file: 'audio',
    button: 'Process audio',
    other: 'Duration (0.05–30 seconds)',
    second: '1',
    note: 'Choose a local audio or video file. The built-in example contains one second of silence.',
    engine: 'video'
  },
  'audio-eq': {
    label: 'Start time in seconds',
    example: '0',
    file: 'audio',
    button: 'Process audio',
    other: 'Cutoff in Hz (first 30 seconds from start)',
    second: '120',
    note: 'Choose a local audio or video file. The built-in example contains one second of silence.',
    modes: ['High-pass', 'Low-pass'],
    engine: 'video'
  },
  'audio-wave': {
    label: 'Start time in seconds',
    example: '0',
    file: 'audio',
    button: 'Process audio',
    other: 'Duration (0.05–30 seconds)',
    second: '1',
    note: 'Choose a local audio or video file. The built-in example contains one second of silence.',
    engine: 'video'
  },
  'audio-spectrum': {
    label: 'Start time in seconds',
    example: '0',
    file: 'audio',
    button: 'Process audio',
    other: 'Duration (0.05–30 seconds)',
    second: '1',
    note: 'Choose a local audio or video file. The built-in example contains one second of silence.',
    engine: 'video'
  },
  'audio-compress': {
    label: 'Start time in seconds',
    example: '0',
    file: 'audio',
    button: 'Process audio',
    other: 'Duration (0.05–30 seconds)',
    second: '1',
    note: 'Choose a local audio or video file. The built-in example contains one second of silence.',
    modes: ['96k', '64k', '128k', '192k'],
    engine: 'video'
  },
  'source-outline': {
    label: 'Source code',
    example:
      'import { readFile } from "fs";\n// Load an entry\nexport function greet(name) {\n  const message = "Hello " + name;\n  console.log(message);\n  return message;\n}',
    button: 'Inspect',
    modes: [
      'JavaScript',
      'Python',
      'TypeScript',
      'TSX',
      'Go',
      'Rust',
      'Java',
      'C++',
      'C#',
      'PHP',
      'Ruby',
      'Bash',
      'PowerShell',
      'CSS',
      'INI',
      'Regex'
    ],
    engine: 'syntax'
  },
  'source-tokens': {
    label: 'Source code',
    example:
      'import { readFile } from "fs";\n// Load an entry\nexport function greet(name) {\n  const message = "Hello " + name;\n  console.log(message);\n  return message;\n}',
    button: 'Inspect',
    modes: [
      'JavaScript',
      'Python',
      'TypeScript',
      'TSX',
      'Go',
      'Rust',
      'Java',
      'C++',
      'C#',
      'PHP',
      'Ruby',
      'Bash',
      'PowerShell',
      'CSS',
      'INI',
      'Regex'
    ],
    engine: 'syntax'
  },
  'source-identifiers': {
    label: 'Source code',
    example:
      'import { readFile } from "fs";\n// Load an entry\nexport function greet(name) {\n  const message = "Hello " + name;\n  console.log(message);\n  return message;\n}',
    button: 'Inspect',
    modes: [
      'JavaScript',
      'Python',
      'TypeScript',
      'TSX',
      'Go',
      'Rust',
      'Java',
      'C++',
      'C#',
      'PHP',
      'Ruby',
      'Bash',
      'PowerShell',
      'CSS',
      'INI',
      'Regex'
    ],
    engine: 'syntax'
  },
  'source-strings': {
    label: 'Source code',
    example:
      'import { readFile } from "fs";\n// Load an entry\nexport function greet(name) {\n  const message = "Hello " + name;\n  console.log(message);\n  return message;\n}',
    button: 'Inspect',
    modes: [
      'JavaScript',
      'Python',
      'TypeScript',
      'TSX',
      'Go',
      'Rust',
      'Java',
      'C++',
      'C#',
      'PHP',
      'Ruby',
      'Bash',
      'PowerShell',
      'CSS',
      'INI',
      'Regex'
    ],
    engine: 'syntax'
  },
  'source-comments': {
    label: 'Source code',
    example:
      'import { readFile } from "fs";\n// Load an entry\nexport function greet(name) {\n  const message = "Hello " + name;\n  console.log(message);\n  return message;\n}',
    button: 'Inspect',
    modes: [
      'JavaScript',
      'Python',
      'TypeScript',
      'TSX',
      'Go',
      'Rust',
      'Java',
      'C++',
      'C#',
      'PHP',
      'Ruby',
      'Bash',
      'PowerShell',
      'CSS',
      'INI',
      'Regex'
    ],
    engine: 'syntax'
  },
  'source-imports': {
    label: 'Source code',
    example:
      'import { readFile } from "fs";\n// Load an entry\nexport function greet(name) {\n  const message = "Hello " + name;\n  console.log(message);\n  return message;\n}',
    button: 'Inspect',
    modes: [
      'JavaScript',
      'Python',
      'TypeScript',
      'TSX',
      'Go',
      'Rust',
      'Java',
      'C++',
      'C#',
      'PHP',
      'Ruby',
      'Bash',
      'PowerShell',
      'CSS',
      'INI',
      'Regex'
    ],
    engine: 'syntax'
  },
  'source-calls': {
    label: 'Source code',
    example:
      'import { readFile } from "fs";\n// Load an entry\nexport function greet(name) {\n  const message = "Hello " + name;\n  console.log(message);\n  return message;\n}',
    button: 'Inspect',
    modes: [
      'JavaScript',
      'Python',
      'TypeScript',
      'TSX',
      'Go',
      'Rust',
      'Java',
      'C++',
      'C#',
      'PHP',
      'Ruby',
      'Bash',
      'PowerShell',
      'CSS',
      'INI',
      'Regex'
    ],
    engine: 'syntax'
  },
  'source-complexity': {
    label: 'Source code',
    example:
      'import { readFile } from "fs";\n// Load an entry\nexport function greet(name) {\n  const message = "Hello " + name;\n  console.log(message);\n  return message;\n}',
    button: 'Inspect',
    modes: [
      'JavaScript',
      'Python',
      'TypeScript',
      'TSX',
      'Go',
      'Rust',
      'Java',
      'C++',
      'C#',
      'PHP',
      'Ruby',
      'Bash',
      'PowerShell',
      'CSS',
      'INI',
      'Regex'
    ],
    engine: 'syntax'
  },
  'source-shape': {
    label: 'Source code',
    example:
      'import { readFile } from "fs";\n// Load an entry\nexport function greet(name) {\n  const message = "Hello " + name;\n  console.log(message);\n  return message;\n}',
    button: 'Inspect',
    modes: [
      'JavaScript',
      'Python',
      'TypeScript',
      'TSX',
      'Go',
      'Rust',
      'Java',
      'C++',
      'C#',
      'PHP',
      'Ruby',
      'Bash',
      'PowerShell',
      'CSS',
      'INI',
      'Regex'
    ],
    engine: 'syntax'
  },
  'source-sexpr': {
    label: 'Source code',
    example:
      'import { readFile } from "fs";\n// Load an entry\nexport function greet(name) {\n  const message = "Hello " + name;\n  console.log(message);\n  return message;\n}',
    button: 'Inspect',
    modes: [
      'JavaScript',
      'Python',
      'TypeScript',
      'TSX',
      'Go',
      'Rust',
      'Java',
      'C++',
      'C#',
      'PHP',
      'Ruby',
      'Bash',
      'PowerShell',
      'CSS',
      'INI',
      'Regex'
    ],
    engine: 'syntax'
  },
  'code-modules': {
    label: 'Source',
    example: 'export const add = (a, b) => a + b',
    button: 'Transform',
    modes: ['CommonJS', 'IIFE', 'ESM'],
    engine: 'transpile'
  },
  'code-target': {
    label: 'Source',
    example: 'const title = obj?.title ?? "Untitled"',
    button: 'Transform',
    modes: ['ES2015', 'ES2017', 'ES2019', 'ES2020', 'ES2022'],
    engine: 'transpile'
  },
  'code-source-map': {
    label: 'Source',
    example: 'export const add = (a, b) => a + b',
    button: 'Transform',
    modes: ['JS', 'TS', 'JSX', 'TSX', 'CSS'],
    engine: 'transpile'
  },
  'code-validate': {
    label: 'Source',
    example: 'export const add = (a, b) => a + b',
    button: 'Validate',
    modes: ['JS', 'TS', 'JSX', 'TSX', 'CSS'],
    engine: 'transpile'
  },
  'code-clean': {
    label: 'Source',
    example: 'function log(n) { console.log(n); debugger; return n }',
    button: 'Transform',
    note: 'Arguments passed to console calls are removed too.',
    engine: 'transpile'
  },
  'code-ascii': {
    label: 'Source',
    example: 'const city = "İstanbul"',
    button: 'Transform',
    modes: ['JS', 'CSS'],
    engine: 'transpile'
  },
  'css-compat': {
    label: 'Source',
    example: '.card { & > p { color: rgb(30 55 70 / .5); } }',
    button: 'Transform',
    modes: ['Chrome90', 'Firefox90', 'Safari14'],
    engine: 'transpile'
  },
  'css-modules': {
    label: 'Source',
    example: '.card { padding: 1em; } .card .title { font-weight: bold }',
    button: 'Transform',
    engine: 'transpile'
  },
  'barcode-create': {
    label: 'Payload',
    example: '12345678',
    button: 'Generate PNG',
    modes: ['Code128', 'Code39', 'Code93', 'ITF'],
    engine: 'barcode'
  },
  'retail-code': {
    label: 'Payload',
    example: '4006381333931',
    button: 'Generate PNG',
    modes: ['EAN13', 'EAN8', 'UPCA', 'UPCE'],
    note: 'Use the number of digits required by the selected format.',
    engine: 'barcode'
  },
  'matrix-create': {
    label: 'Payload',
    example: 'CSBUDDY123',
    button: 'Generate PNG',
    engine: 'barcode'
  },
  'aztec-create': {
    label: 'Payload',
    example: 'CSBUDDY123',
    button: 'Generate PNG',
    engine: 'barcode'
  },
  pdf417: { label: 'Payload', example: 'CSBUDDY123', button: 'Generate PNG', engine: 'barcode' },
  'qr-wifi': {
    label: 'Network name',
    example: 'Workshop',
    button: 'Generate PNG',
    modes: ['WPA', 'WEP', 'Open'],
    other: 'Passphrase (skip for open networks)',
    second: 'demo-only',
    note: 'Anyone with this image can read the connection details.',
    engine: 'barcode'
  },
  'qr-contact': {
    label: 'Full name',
    example: 'Alex Example',
    button: 'Generate PNG',
    other: 'Email address and phone on separate lines',
    second: 'alex@example.org\n+12025550124',
    engine: 'barcode'
  },
  'qr-batch': {
    label: 'Payload',
    example: 'https://example.org/docs\nhttps://example.org/api',
    button: 'Create ZIP',
    engine: 'barcode'
  },
  'sqlite-query': {
    file: 'db',
    label: 'SQL',
    example: 'SELECT topic, COUNT(*) AS courses FROM courses GROUP BY topic',
    button: 'Query',
    note: 'Read-only copy. The preview is limited to 200 rows.',
    engine: 'sqlite'
  },
  'sqlite-columns': {
    file: 'db',
    label: 'Table name',
    example: 'courses',
    button: 'Inspect',
    note: 'Read-only copy. The preview is limited to 200 rows.',
    engine: 'sqlite'
  },
  'sqlite-foreign': {
    file: 'db',
    label: 'Table name',
    example: 'courses',
    button: 'Inspect',
    note: 'Read-only copy. The preview is limited to 200 rows.',
    engine: 'sqlite'
  },
  'sqlite-indexes': {
    file: 'db',
    label: 'Table name',
    example: 'courses',
    button: 'Inspect',
    note: 'Read-only copy. The preview is limited to 200 rows.',
    engine: 'sqlite'
  },
  'sqlite-integrity': {
    file: 'db',
    label: 'Maximum reported errors (1–200)',
    example: '20',
    button: 'Inspect',
    note: 'Read-only copy. The preview is limited to 200 rows.',
    modes: ['Quick', 'Full', 'Foreign keys'],
    engine: 'sqlite'
  },
  'sqlite-stats': {
    file: 'db',
    label: 'Report title',
    example: 'Storage',
    button: 'Inspect',
    note: 'Read-only copy. The preview is limited to 200 rows.',
    engine: 'sqlite'
  },
  'sqlite-export': {
    file: 'db',
    label: 'Table name',
    example: 'courses',
    button: 'Export',
    note: 'BLOBs become hexadecimal strings. Large integers are represented as decimal strings.',
    modes: ['CSV', 'JSON'],
    engine: 'sqlite'
  },
  'sqlite-explain': {
    file: 'db',
    label: 'SQL',
    example: "SELECT * FROM courses WHERE topic = 'Data'",
    button: 'Inspect',
    note: 'Read-only copy. The preview is limited to 200 rows.',
    engine: 'sqlite'
  },
  'graph-order': {
    label: 'One node followed by its destinations per line',
    example: 'Build Test Lint\nTest Ship\nLint Ship\nShip Deploy',
    button: 'Analyze',
    engine: 'graph'
  },
  'graph-path': {
    label: 'One node followed by its destinations per line',
    example: 'Build Test Lint\nTest Ship\nLint Ship\nShip Deploy',
    button: 'Analyze',
    other: 'Start and destination',
    second: 'Build Deploy',
    engine: 'graph'
  },
  'graph-scc': {
    label: 'One node followed by its destinations per line',
    example: 'A B\nB A C\nC D\nD C',
    button: 'Analyze',
    engine: 'graph'
  },
  'graph-degree': {
    label: 'One node followed by its destinations per line',
    example: 'Build Test Lint\nTest Ship\nLint Ship\nShip Deploy',
    button: 'Analyze',
    engine: 'graph'
  },
  'graph-matrix': {
    label: 'One node followed by its destinations per line',
    example: 'Build Test Lint\nTest Ship\nLint Ship\nShip Deploy',
    button: 'Analyze',
    engine: 'graph'
  },
  'graph-reach': {
    label: 'One node followed by its destinations per line',
    example: 'Build Test Lint\nTest Ship\nLint Ship\nShip Deploy',
    button: 'Analyze',
    engine: 'graph'
  },
  'graph-components': {
    label: 'One node followed by its destinations per line',
    example: 'A B C\nB D\nX Y',
    button: 'Analyze',
    engine: 'graph'
  },
  'graph-reverse': {
    label: 'One node followed by its destinations per line',
    example: 'Build Test Lint\nTest Ship\nLint Ship\nShip Deploy',
    button: 'Analyze',
    engine: 'graph'
  },
  'graph-bipartite': {
    label: 'One node followed by its destinations per line',
    example: 'Build Test Lint\nTest Ship\nLint Ship\nShip Deploy',
    button: 'Analyze',
    engine: 'graph'
  },
  'graph-sources': {
    label: 'One node followed by its destinations per line',
    example: 'Build Test Lint\nTest Ship\nLint Ship\nShip Deploy',
    button: 'Analyze',
    engine: 'graph'
  },
  'graph-rank': {
    label: 'One node followed by its destinations per line',
    example: 'Build Test Lint\nTest Ship\nLint Ship\nShip Deploy',
    button: 'Analyze',
    engine: 'graph'
  },
  'graph-dot': {
    label: 'One node followed by its destinations per line',
    example: 'Build Test Lint\nTest Ship\nLint Ship\nShip Deploy',
    button: 'Analyze',
    engine: 'graph'
  },
  'wat-format': {
    label: 'WebAssembly text',
    button: 'Analyze',
    example: '(module (func $answer (export "answer") (result i32) i32.const 42))',
    modes: ['Folded', 'Linear'],
    engine: 'wat'
  },
  'wat-validate': {
    label: 'WebAssembly text',
    button: 'Analyze',
    example: '(module (func $answer (export "answer") (result i32) i32.const 42))',
    engine: 'wat'
  },
  'wat-base64': {
    label: 'WebAssembly text',
    button: 'Analyze',
    example: '(module (func $answer (export "answer") (result i32) i32.const 42))',
    engine: 'wat'
  },
  'wasm-sections': {
    label: 'Base64 module or select a file',
    button: 'Analyze',
    example: 'AGFzbQEAAAABBQFgAAF/AwIBAAcKAQZhbnN3ZXIAAAoGAQQAQSoL',
    file: 'wasm',
    engine: 'wat'
  },
  'wasm-compact': {
    label: 'Base64 module or select a file',
    button: 'Analyze',
    example: 'AGFzbQEAAAAABQRuYW1l',
    file: 'wasm',
    note: 'Removes all custom sections, including debug names and tool metadata. Keep the original.',
    engine: 'wat'
  },
  'json-go': {
    label: 'JSON sample object',
    example:
      '{"id":42,"displayName":"Ada","active":true,"stats":{"points":98.5},"tags":["web","data"]}',
    button: 'Generate',
    other: 'Model name',
    second: 'Profile',
    note: 'Inferred from a single sample. Use simple field identifiers. Arrays use their first item. Review nulls and numeric widths before use.'
  },
  'json-rust': {
    label: 'JSON sample object',
    example:
      '{"id":42,"displayName":"Ada","active":true,"stats":{"points":98.5},"tags":["web","data"]}',
    button: 'Generate',
    other: 'Model name',
    second: 'Profile',
    note: 'Inferred from a single sample. Use simple field identifiers. Arrays use their first item. Review nulls and numeric widths before use.'
  },
  'json-python': {
    label: 'JSON sample object',
    example:
      '{"id":42,"displayName":"Ada","active":true,"stats":{"points":98.5},"tags":["web","data"]}',
    button: 'Generate',
    other: 'Model name',
    second: 'Profile',
    note: 'Inferred from a single sample. Use simple field identifiers. Arrays use their first item. Review nulls and numeric widths before use.'
  },
  'json-java': {
    label: 'JSON sample object',
    example:
      '{"id":42,"displayName":"Ada","active":true,"stats":{"points":98.5},"tags":["web","data"]}',
    button: 'Generate',
    other: 'Model name',
    second: 'Profile',
    note: 'Inferred from a single sample. Use simple field identifiers. Arrays use their first item. Review nulls and numeric widths before use.'
  },
  'json-kotlin': {
    label: 'JSON sample object',
    example:
      '{"id":42,"displayName":"Ada","active":true,"stats":{"points":98.5},"tags":["web","data"]}',
    button: 'Generate',
    other: 'Model name',
    second: 'Profile',
    note: 'Inferred from a single sample. Use simple field identifiers. Arrays use their first item. Review nulls and numeric widths before use.'
  },
  'json-csharp': {
    label: 'JSON sample object',
    example:
      '{"id":42,"displayName":"Ada","active":true,"stats":{"points":98.5},"tags":["web","data"]}',
    button: 'Generate',
    other: 'Model name',
    second: 'Profile',
    note: 'Inferred from a single sample. Use simple field identifiers. Arrays use their first item. Review nulls and numeric widths before use.'
  },
  'json-swift': {
    label: 'JSON sample object',
    example:
      '{"id":42,"displayName":"Ada","active":true,"stats":{"points":98.5},"tags":["web","data"]}',
    button: 'Generate',
    other: 'Model name',
    second: 'Profile',
    note: 'Inferred from a single sample. Use simple field identifiers. Arrays use their first item. Review nulls and numeric widths before use.'
  },
  'json-graphql': {
    label: 'JSON sample object',
    example:
      '{"id":42,"displayName":"Ada","active":true,"stats":{"points":98.5},"tags":["web","data"]}',
    button: 'Generate',
    other: 'Model name',
    second: 'Profile',
    note: 'Inferred from a single sample. Use simple field identifiers. Arrays use their first item. Review nulls and numeric widths before use.'
  },
  'json-zod': {
    label: 'JSON sample object',
    example:
      '{"id":42,"displayName":"Ada","active":true,"stats":{"points":98.5},"tags":["web","data"]}',
    button: 'Generate',
    other: 'Model name',
    second: 'Profile',
    note: 'Inferred from a single sample. Use simple field identifiers. Arrays use their first item. Review nulls and numeric widths before use.'
  },
  'json-jsdoc': {
    label: 'JSON sample object',
    example:
      '{"id":42,"displayName":"Ada","active":true,"stats":{"points":98.5},"tags":["web","data"]}',
    button: 'Generate',
    other: 'Model name',
    second: 'Profile',
    note: 'Inferred from a single sample. Use simple field identifiers. Arrays use their first item. Review nulls and numeric widths before use.'
  },
  'json-flow': {
    label: 'JSON sample object',
    example:
      '{"id":42,"displayName":"Ada","active":true,"stats":{"points":98.5},"tags":["web","data"]}',
    button: 'Generate',
    other: 'Model name',
    second: 'Profile',
    note: 'Inferred from a single sample. Use simple field identifiers. Arrays use their first item. Review nulls and numeric widths before use.'
  },
  'json-proto': {
    label: 'JSON sample object',
    example:
      '{"id":42,"displayName":"Ada","active":true,"stats":{"points":98.5},"tags":["web","data"]}',
    button: 'Generate',
    other: 'Model name',
    second: 'Profile',
    note: 'Generate a draft from one object. Arrays use their first item. Keep assigned field numbers stable when evolving a schema.'
  },
  'json-ddl': {
    label: 'JSON sample object',
    example:
      '{"id":42,"displayName":"Ada","active":true,"stats":{"points":98.5},"tags":["web","data"]}',
    button: 'Generate',
    other: 'Model name',
    second: 'Profile',
    note: 'Inferred from a single sample. Use simple field identifiers. Arrays use their first item. Review nulls and numeric widths before use.'
  },
  'json-bigquery': {
    label: 'JSON sample object',
    example:
      '{"id":42,"displayName":"Ada","active":true,"stats":{"points":98.5},"tags":["web","data"]}',
    button: 'Generate',
    other: 'Model name',
    second: 'Profile',
    note: 'Inferred from a single sample. Use simple field identifiers. Arrays use their first item. Review nulls and numeric widths before use.'
  },
  'json-dart': {
    label: 'JSON sample object',
    example:
      '{"id":42,"displayName":"Ada","active":true,"stats":{"points":98.5},"tags":["web","data"]}',
    button: 'Generate',
    other: 'Model name',
    second: 'Profile',
    note: 'Inferred from a single sample. Use simple field identifiers. Arrays use their first item. Review nulls and numeric widths before use.'
  },
  'json-scala': {
    label: 'JSON sample object',
    example:
      '{"id":42,"displayName":"Ada","active":true,"stats":{"points":98.5},"tags":["web","data"]}',
    button: 'Generate',
    other: 'Model name',
    second: 'Profile',
    note: 'Inferred from a single sample. Use simple field identifiers. Arrays use their first item. Review nulls and numeric widths before use.'
  },
  'csv-pivot': {
    label: 'CSV with headers',
    example: 'team,day,score\nA,Mon,8\nB,Tue,9\nA,Tue,5\nA,Mon,6',
    button: 'Transform',
    other: 'Row, column and value headers',
    second: 'team,day,score',
    modes: ['Sum', 'Count', 'Mean', 'Min', 'Max']
  },
  'csv-fill': {
    label: 'CSV with headers',
    example: 'id,name\n1,Ada\n2,\n3,Lin',
    button: 'Transform',
    modes: ['Forward', 'Backward', 'Constant'],
    other: 'Replacement for constant mode',
    second: 'Unknown'
  },
  'csv-rename': {
    label: 'CSV with headers',
    example: 'team,day,score\nA,Mon,8\nB,Tue,9\nA,Tue,5\nA,Mon,6',
    button: 'Transform',
    other: 'Header mapping',
    second: '{"team":"group","day":"weekday"}'
  },
  'csv-math': {
    label: 'CSV with headers',
    example: 'price,count\n12.50,2\n7,4',
    button: 'Transform',
    other: 'Left, right and output headers',
    second: 'price,count,total',
    modes: ['Multiply', 'Divide', 'Add', 'Subtract']
  },
  'csv-combine': {
    label: 'CSV with headers',
    example: 'team,day,score\nA,Mon,8\nB,Tue,9\nA,Tue,5\nA,Mon,6',
    button: 'Transform',
    other: 'Source headers, then output header',
    second: 'team,day,label',
    modes: ['Space', 'Dash', 'Slash', 'None']
  },
  'csv-split-field': {
    label: 'CSV with headers',
    example: 'name,team\nAda Lovelace,A\nAlan Turing,B',
    button: 'Transform',
    other: 'Header',
    second: 'name',
    modes: ['Space', 'Pipe', 'Slash', 'Dash']
  },
  'csv-types': {
    label: 'CSV with headers',
    example: 'team,day,score\nA,Mon,8\nB,Tue,9\nA,Tue,5\nA,Mon,6',
    button: 'Transform'
  },
  'csv-ddl': {
    label: 'CSV with headers',
    example: 'team,day,score\nA,Mon,8\nB,Tue,9\nA,Tue,5\nA,Mon,6',
    button: 'Transform',
    other: 'Table name',
    second: 'scores'
  },
  'csv-yaml': {
    label: 'CSV with headers',
    example: 'team,day,score\nA,Mon,8\nB,Tue,9\nA,Tue,5\nA,Mon,6',
    button: 'Transform'
  },
  'csv-fixed': {
    label: 'CSV with headers',
    example: 'team,day,score\nA,Mon,8\nB,Tue,9\nA,Tue,5\nA,Mon,6',
    button: 'Transform'
  },
  'fixed-csv': {
    label: 'Fixed-width text',
    example: 'name    score\nAda     84\nDeniz   93',
    button: 'Transform',
    other: 'Column widths (last column takes the rest)',
    second: '8'
  },
  'csv-wiki': {
    label: 'CSV with headers',
    example: 'team,day,score\nA,Mon,8\nB,Tue,9\nA,Tue,5\nA,Mon,6',
    button: 'Transform'
  },
  'csv-sample': {
    label: 'CSV with headers',
    example: 'team,day,score\nA,Mon,8\nB,Tue,9\nA,Tue,5\nA,Mon,6',
    button: 'Transform',
    other: 'Row count',
    second: '2'
  },
  'csv-blank-columns': {
    label: 'CSV with headers',
    example: 'name,alias,team\nAda,,A\nLin,,B',
    button: 'Transform'
  },
  'csv-diff': {
    label: 'CSV with headers',
    example: 'id,score\n1,70\n2,90',
    button: 'Transform',
    other: 'Second CSV with matching headers',
    second: 'id,score\n1,75\n3,90'
  },
  'csv-geo': {
    label: 'CSV with headers',
    example: 'name,lat,lon\nLondon,51.5,-0.12\nBerlin,52.51,13.4',
    button: 'Transform',
    other: 'Latitude and longitude headers',
    second: 'lat,lon'
  },
  'geo-csv': {
    label: 'GeoJSON FeatureCollection',
    example:
      '{"type":"FeatureCollection","features":[{"type":"Feature","geometry":{"type":"Point","coordinates":[13.4,52.51]},"properties":{"name":"Berlin"}}]}',
    button: 'Transform'
  },
  'csv-matrix': {
    label: 'CSV with headers',
    example: 'hours,score,cost\n1,50,30\n2,80,40\n3,95,55',
    button: 'Transform'
  },
  'csv-stack': {
    label: 'CSV with headers',
    example: 'team,day,score\nA,Mon,8\nB,Tue,9\nA,Tue,5\nA,Mon,6',
    button: 'Transform',
    other: 'More CSV data',
    second: 'score,team,note\n12,C,new'
  },
  'csv-explode': {
    label: 'CSV with headers',
    example: 'name,tags\nAda,Go|SQL\nLin,JS',
    button: 'Transform',
    other: 'Header',
    second: 'tags',
    modes: ['Pipe', 'Space', 'Slash', 'Dash']
  },
  base58: {
    label: 'Text or encoded value',
    example: 'İstanbul 🌍',
    modes: ['Encode', 'Decode'],
    button: 'Convert'
  },
  base36: {
    label: 'Text or encoded value',
    example: 'İstanbul 🌍',
    modes: ['Encode', 'Decode'],
    button: 'Convert'
  },
  base32hex: {
    label: 'Text or encoded value',
    example: 'İstanbul 🌍',
    modes: ['Encode', 'Decode'],
    button: 'Convert'
  },
  crockford: {
    label: 'Text or encoded value',
    example: 'İstanbul 🌍',
    modes: ['Encode', 'Decode'],
    button: 'Convert'
  },
  base45: {
    label: 'Text or encoded value',
    example: 'İstanbul 🌍',
    modes: ['Encode', 'Decode'],
    button: 'Convert'
  },
  ascii85: {
    label: 'Text or encoded value',
    example: 'İstanbul 🌍',
    modes: ['Encode', 'Decode'],
    button: 'Convert'
  },
  z85: {
    label: 'Text or encoded value',
    example: 'abcd1234',
    modes: ['Encode', 'Decode'],
    button: 'Convert',
    note: 'UTF-8 length must be a multiple of four.'
  },
  'base64-hex': {
    label: 'Base64 or hexadecimal bytes',
    example: 'AAH/',
    modes: ['Base64 to hex', 'Hex to Base64'],
    button: 'Convert'
  },
  'base32-64': {
    label: 'Base32 or Base64',
    example: 'MZXW6===',
    modes: ['Base32 to Base64', 'Base64 to Base32'],
    button: 'Convert'
  },
  'unicode-points': {
    label: 'Text or encoded value',
    example: 'İstanbul 🌍',
    modes: ['Encode', 'Decode'],
    button: 'Convert'
  },
  utf32: {
    label: 'Text or encoded value',
    example: 'İstanbul 🌍',
    modes: ['Encode', 'Decode'],
    button: 'Convert'
  },
  varint: {
    label: 'Unsigned decimal integer or hex bytes',
    example: '300',
    modes: ['Encode', 'Decode'],
    button: 'Convert'
  },
  zigzag: { label: 'Integer', example: '-125', modes: ['Encode', 'Decode'], button: 'Convert' },
  'json-pointer-token': {
    label: 'Text or encoded value',
    example: 'tags/one~two',
    modes: ['Encode', 'Decode'],
    button: 'Convert'
  },
  'mime-word': {
    label: 'Text or encoded value',
    example: 'Hello İstanbul',
    modes: ['Encode', 'Decode'],
    button: 'Convert'
  },
  netstring: {
    label: 'Text or encoded value',
    example: 'İstanbul 🌍',
    modes: ['Encode', 'Decode'],
    button: 'Convert'
  },
  'sql-quote': { label: 'Input text', example: "It's a $5 sample", button: 'Escape' },
  'shell-quote': { label: 'Input text', example: "It's a $5 sample", button: 'Escape' },
  'csv-escape': { label: 'Input text', example: 'Hello, "world"', button: 'Escape' },
  'css-escape': { label: 'Input text', example: '23 examples!', button: 'Escape' },
  'utf8-size': { label: 'Input text', example: "It's a $5 sample", button: 'Measure' },
  'curl-fetch': {
    label: 'cURL command',
    example:
      "curl 'https://example.org/items' -H 'Content-Type: application/json' -d '{\"name\":\"Ada\"}'",
    button: 'Convert',
    note: 'Supports literal HTTP(S) URLs, -H, -X and one inline -d. Commands and requests are never executed. Remove any credentials before pasting.'
  },
  'curl-python': {
    label: 'cURL command',
    example:
      "curl 'https://example.org/items' -H 'Content-Type: application/json' -d '{\"name\":\"Ada\"}'",
    button: 'Convert',
    note: 'Supports literal HTTP(S) URLs, -H, -X and one inline -d. Commands and requests are never executed. Remove any credentials before pasting.'
  },
  'curl-http': {
    label: 'cURL command',
    example:
      "curl 'https://example.org/items' -H 'Content-Type: application/json' -d '{\"name\":\"Ada\"}'",
    button: 'Convert',
    note: 'Supports literal HTTP(S) URLs, -H, -X and one inline -d. Commands and requests are never executed. Remove any credentials before pasting.'
  },
  'curl-json': {
    label: 'cURL command',
    example:
      "curl 'https://example.org/items' -H 'Content-Type: application/json' -d '{\"name\":\"Ada\"}'",
    button: 'Convert',
    note: 'Supports literal HTTP(S) URLs, -H, -X and one inline -d. Commands and requests are never executed. Remove any credentials before pasting.'
  },
  'http-curl': {
    label: 'Request text',
    example:
      'POST /items HTTP/1.1\nHost: example.org\nContent-Type: application/json\n\n{"name":"Ada"}',
    button: 'Build',
    note: 'Local text only. Use sample data with no credentials.',
    modes: ['HTTPS', 'HTTP']
  },
  'http-fetch': {
    label: 'Request text',
    example:
      'POST /items HTTP/1.1\nHost: example.org\nContent-Type: application/json\n\n{"name":"Ada"}',
    button: 'Build',
    note: 'Local text only. Use sample data with no credentials.',
    modes: ['HTTPS', 'HTTP']
  },
  'http-parts': {
    label: 'Request text',
    example:
      'POST /items HTTP/1.1\nHost: example.org\nContent-Type: application/json\n\n{"name":"Ada"}',
    button: 'Parse',
    note: 'Local text only. Use sample data with no credentials.'
  },
  'http-builder': {
    label: 'HTTP or HTTPS URL',
    example: 'https://example.org/api/messages?limit=10',
    button: 'Build',
    note: 'Local text only. Use sample data with no credentials.',
    other: 'JSON body (optional)',
    second: '{"name":"Ada","active":true}',
    modes: ['POST', 'PUT', 'PATCH', 'GET', 'DELETE']
  },
  'graphql-request': {
    label: 'GraphQL operation',
    example: 'query List { items { id name } }',
    button: 'Build',
    note: 'Local text only. Use sample data with no credentials.',
    other: 'Endpoint URL, then optional JSON variables',
    second: 'https://example.org/graphql\n{}'
  },
  'har-report': {
    label: 'HAR export',
    example:
      '{"log":{"entries":[{"request":{"method":"GET","url":"https://example.org/index"},"response":{"status":200,"bodySize":1204},"time":64.3}]}}',
    button: 'Summarize',
    note: 'Local text only. Use sample data with no credentials.'
  },
  'accept-language': {
    label: 'Language ranges',
    example: 'tr-TR,tr;q=0.9,en;q=0.8,*;q=0.1',
    button: 'Build',
    note: 'Local text only. Use sample data with no credentials.'
  },
  'cache-directives': {
    label: 'Cache-Control value',
    example: 'public, max-age=3600, stale-while-revalidate=600',
    button: 'Build',
    note: 'Local text only. Use sample data with no credentials.'
  },
  'url-diff': {
    label: 'First URL',
    example: 'https://example.org/docs?a=1&a=2',
    button: 'Compare',
    note: 'Local text only. Use sample data with no credentials.',
    other: 'Second URL',
    second: 'https://example.org/docs?a=1&b=true'
  },
  'url-sort': {
    label: 'URL',
    example: 'https://example.org/?z=1&b=2&a=3',
    button: 'Build',
    note: 'Local text only. Use sample data with no credentials.'
  },
  'url-append': {
    label: 'URL',
    example: 'https://example.org/catalog',
    button: 'Build',
    note: 'Local text only. Use sample data with no credentials.',
    other: 'JSON object of query values',
    second: '{"q":"C++","tag":["go","web"]}'
  },
  'url-template': {
    label: 'URL template',
    example: 'https://example.org/items/{id}?q={q}',
    button: 'Build',
    note: 'Local text only. Use sample data with no credentials.',
    other: 'JSON values',
    second: '{"id":10,"q":"tea & coffee"}'
  },
  'data-attributes': {
    label: 'One name per line',
    example: 'data-order-id\ndata-user-name',
    button: 'Build',
    note: 'Local text only. Use sample data with no credentials.',
    modes: ['Attribute to key', 'Key to attribute']
  },
  disposition: {
    label: 'File name',
    example: 'İstanbul report.pdf',
    button: 'Build',
    note: 'Local text only. Use sample data with no credentials.',
    modes: ['Attachment', 'Inline']
  },
  'basic-link': {
    label: 'One URL per line',
    example: 'https://example.org/page/2',
    button: 'Build',
    note: 'Local text only. Use sample data with no credentials.',
    modes: ['next', 'prev', 'canonical', 'preload']
  },
  'form-body': {
    label: 'Flat JSON object',
    example: '{"name":"Ada","active":true}',
    button: 'Build',
    note: 'Local text only. Use sample data with no credentials.',
    other: 'Form action',
    second: 'https://example.org/items',
    modes: ['POST', 'GET']
  },
  'http-status': {
    label: 'Status code or search term',
    example: '404',
    button: 'Look up',
    note: 'Local text only. Use sample data with no credentials.'
  },
  'semver-compare': {
    label: 'Version',
    example: '1.4.5',
    button: 'Check',
    other: 'Another version',
    second: '1.5.0'
  },
  'semver-bump': {
    label: 'Version',
    example: '1.4.5',
    button: 'Check',
    modes: ['patch', 'minor', 'major', 'prerelease', 'preminor', 'premajor', 'prepatch']
  },
  'semver-range': {
    label: 'Versions separated by spaces',
    example: '1.0.0 1.5.1 2.0.0',
    button: 'Check',
    other: 'Version requirement',
    second: '^1.4.0'
  },
  'semver-sort': {
    label: 'Versions separated by spaces',
    example: '1.0.0 1.0.0-beta 0.9.5 2.0.0',
    button: 'Check',
    modes: ['Newest', 'Oldest']
  },
  'semver-intersect': {
    label: 'First range',
    example: '^2.1.0',
    button: 'Check',
    other: 'Second range',
    second: '>=2.4.0 <3'
  },
  'package-diff': {
    label: 'Old package.json',
    example: '{"dependencies":{"alpha":"1.0.0","beta":"^1.1.0"}}',
    button: 'Check',
    other: 'New package.json',
    second: '{"dependencies":{"alpha":"1.5.0","gamma":"1.0.0"}}'
  },
  'package-scripts': {
    label: 'package.json',
    example: '{"scripts":{"dev":"vite","build":"tsc"}}',
    button: 'List'
  },
  'package-ranges': {
    label: 'package.json',
    example: '{"dependencies":{"alpha":"^1.0.0","beta":"~2.3.4"}}',
    button: 'Check'
  },
  'env-example': {
    label: 'Single-line .env entries',
    example: '# Development\nPORT=3000\nAPP_NAME=Demo',
    button: 'Clear values'
  },
  'env-compare': {
    label: 'First .env',
    example: 'PORT=3000\nAPP_NAME=Example',
    button: 'Check',
    other: 'Second .env',
    second: 'PORT=4000\nAPI_URL=https://example.org'
  },
  'json-env': {
    label: 'Flat object',
    example: '{"APP_NAME":"Demo site","PORT":8080}',
    button: 'Convert'
  },
  'env-export': {
    label: 'Flat object',
    example: '{"PORT":3000,"TITLE":"Ada’s page"}',
    button: 'Convert'
  },
  'git-stats': {
    label: 'Unified diff',
    example: '--- a/demo.txt\n+++ b/demo.txt\n@@ -1 +1,2 @@\n-old\n+new\n+next',
    button: 'Check'
  },
  conflict: {
    label: 'Conflicted text',
    example: 'line 1\n<<<<<<< HEAD\ncurrent\n=======\nincoming\n>>>>>>> main',
    button: 'Resolve',
    modes: ['Current', 'Incoming', 'Both']
  },
  'git-conventional': {
    label: 'Commit message',
    example: 'feat(api)!: rename the status field',
    button: 'Check'
  },
  'diff-paths': {
    label: 'Git diff',
    example: 'diff --git a/src/index.js b/src/index.js\n--- a/src/index.js\n+++ b/src/index.js',
    button: 'Check'
  },
  'image-reference': {
    label: 'Image reference',
    example: 'ghcr.io/example/web:1.4.0',
    button: 'Check'
  },
  'retry-schedule': {
    label: 'First delay, factor, cap and retries',
    example: '1 2 60 8',
    button: 'Calculate'
  },
  glob: {
    label: 'Paths, one per line',
    example: 'web/page.ts\nweb/icons/home.svg\nweb/app/tools/registry.ts',
    button: 'Check',
    other: 'Path pattern',
    second: 'web/**/*.ts',
    modes: ['Matches', 'Non-matches']
  },
  'path-tree': {
    label: 'One path per line',
    example: 'src/app.ts\nsrc/routes/index.ts\npackage.json',
    button: 'Render'
  },
  'cron-human': { label: 'Cron expression', example: '30 9 * * MON-FRI', button: 'Explain' },
  'cron-build': {
    label: '24-hour time',
    example: '09:30',
    button: 'Create schedule',
    modes: ['Every day', 'Weekdays', 'Weekends', 'Every Monday', 'First of month']
  },
  age: {
    label: 'Date (YYYY-MM-DD)',
    example: '2000-02-29',
    button: 'Calculate',
    other: 'As of (YYYY-MM-DD)',
    second: '2027-03-02'
  },
  'week-date': { label: 'Year-Wweek-weekday', example: '2027-W01-1', button: 'Calculate' },
  'date-quarter': {
    label: 'Date (YYYY-MM-DD)',
    example: '2027-01-01',
    button: 'Calculate',
    other: 'First fiscal month (1–12)',
    second: '4'
  },
  'date-calendar': { label: 'Date (YYYY-MM-DD)', example: '2027-01-01', button: 'Calculate' },
  'date-split': {
    label: 'Date (YYYY-MM-DD)',
    example: '2027-01-01',
    button: 'Calculate',
    other: 'End date and days per batch',
    second: '2027-01-28 7'
  },
  'month-shift': {
    label: 'Date (YYYY-MM-DD)',
    example: '2024-01-31',
    button: 'Calculate',
    other: 'Signed months',
    second: '1'
  },
  'date-random': {
    label: 'Date (YYYY-MM-DD)',
    example: '2027-01-01',
    button: 'Calculate',
    other: 'End date and number of samples',
    second: '2027-12-31 8'
  },
  'date-weekdays': {
    label: 'Date (YYYY-MM-DD)',
    example: '2027-01-01',
    button: 'Calculate',
    other: 'End date (inclusive)',
    second: '2027-01-31'
  },
  'epoch-precision': {
    label: 'Integer epoch',
    example: '1704067200123456789',
    button: 'Calculate',
    modes: ['Nanoseconds', 'Microseconds', 'Milliseconds', 'Seconds']
  },
  'time-12': {
    label: 'Clock time',
    example: '17:30',
    button: 'Calculate',
    modes: ['24 to 12', '12 to 24']
  },
  'day-progress': { label: '24-hour time', example: '17:40', button: 'Calculate' },
  timecode: {
    label: 'HH:MM:SS:FF or frame index',
    example: '00:01:12:08',
    button: 'Calculate',
    other: 'Integer frame rate',
    second: '24',
    modes: ['Timecode to frames', 'Frames to timecode']
  },
  'epoch-snowflake': {
    label: 'Decimal Snowflake ID',
    example: '175928847299117063',
    button: 'Calculate'
  },
  'time-bucket': {
    label: 'UTC times, one per line',
    example: '2027-01-01T09:02Z\n2027-01-01T09:11Z\n2027-01-01T10:04Z',
    button: 'Calculate',
    modes: ['Hour', 'Minute', 'Day', '15 minutes']
  },
  'calendar-ics': {
    label: 'Event title',
    example: 'Release review',
    button: 'Create invite',
    other: 'Start and end timestamps (UTC)',
    second: '2027-01-04T12:00Z 2027-01-04T13:00Z'
  },
  'time-offset': {
    label: 'UTC timestamp',
    example: '2027-01-01T09:00:00Z',
    button: 'Calculate',
    other: 'Offset in ±HH:MM',
    second: '+03:00'
  },
  'ip-kind': {
    label: 'IP address',
    example: '2001:db8::1234',
    button: 'Convert',
    note: 'Address calculations run locally without DNS or network requests.'
  },
  'ip-binary': {
    label: 'IP address',
    example: '2001:db8::1234',
    button: 'Convert',
    note: 'Address calculations run locally without DNS or network requests.'
  },
  'ip-number': {
    label: 'IP address',
    example: '2001:db8::1234',
    button: 'Convert',
    note: 'Address calculations run locally without DNS or network requests.',
    modes: ['Address to integer', 'Integer to address']
  },
  'ip-map': {
    label: 'IP address',
    example: '192.0.2.1',
    button: 'Convert',
    note: 'Address calculations run locally without DNS or network requests.'
  },
  'ip-reverse': {
    label: 'IP address',
    example: '2001:db8::1234',
    button: 'Convert',
    note: 'Address calculations run locally without DNS or network requests.'
  },
  'ip-mask': {
    label: 'Prefix length or subnet mask',
    example: '24',
    button: 'Convert',
    note: 'Address calculations run locally without DNS or network requests.',
    modes: ['IPv4', 'IPv6']
  },
  'ipv6-block': {
    label: 'IPv6 network',
    example: '2001:db8:1::2/64',
    button: 'Convert',
    note: 'Address calculations run locally without DNS or network requests.'
  },
  'cidr-contains': {
    label: 'IP address',
    example: '2001:db8::1234',
    button: 'Check',
    note: 'Address calculations run locally without DNS or network requests.',
    other: 'CIDR block',
    second: '2001:db8::/48'
  },
  'cidr-overlap': {
    label: 'First block',
    example: '192.0.2.0/24',
    button: 'Check',
    note: 'Address calculations run locally without DNS or network requests.',
    other: 'Second block',
    second: '192.0.2.64/26'
  },
  'cidr-split': {
    label: 'Network',
    example: '192.0.2.0/24',
    button: 'Convert',
    note: 'Address calculations run locally without DNS or network requests.',
    other: 'New prefix length',
    second: '26'
  },
  'ip-common': {
    label: 'IP address',
    example: '192.0.2.18',
    button: 'Convert',
    note: 'Address calculations run locally without DNS or network requests.',
    other: 'Second address',
    second: '192.0.2.120'
  },
  'ip-distance': {
    label: 'IP address',
    example: '2001:db8::1234',
    button: 'Convert',
    note: 'Address calculations run locally without DNS or network requests.',
    other: 'Second address',
    second: '2001:db8::1256'
  },
  'mac-format': {
    label: 'MAC address',
    example: '02:ac:15:00:00:05',
    button: 'Convert',
    note: 'Address calculations run locally without DNS or network requests.',
    modes: ['Colon', 'Dash', 'Cisco', 'Compact']
  },
  'mac-flags': {
    label: 'MAC address',
    example: '02:ac:15:00:00:05',
    button: 'Convert',
    note: 'Address calculations run locally without DNS or network requests.'
  },
  'mac-eui': {
    label: 'MAC address',
    example: '02:ac:15:00:00:05',
    button: 'Convert',
    note: 'Address calculations run locally without DNS or network requests.'
  },
  password: {
    label: 'Length (12–256)',
    example: '24',
    button: 'Generate',
    modes: ['Letters, digits and symbols', 'Letters and digits', 'Avoid lookalikes']
  },
  'custom-id': {
    label: 'Length (1–128)',
    example: '18',
    button: 'Generate',
    other: 'Distinct characters',
    second: '0123456789ABCDEFGHJKLMNPQRSTUVWXYZ'
  },
  uuid5: {
    label: 'One name per line',
    example: 'example.org',
    button: 'Generate',
    modes: ['DNS', 'URL', 'OID', 'X.500']
  },
  'uuid-time': { label: 'UUID', example: '01890f2c-bafa-7000-8000-000000000001', button: 'Decode' },
  'ulid-time': { label: 'ULID', example: '01ARZ3NDEKTSV4RRFFQ69G5FAV', button: 'Decode' },
  objectid: { label: 'Count (1–100)', example: '3', button: 'Generate' },
  'objectid-date': { label: 'ObjectId', example: '507f1f77bcf86cd799439011', button: 'Inspect' },
  traceparent: {
    label: 'Count (1–100)',
    example: '3',
    button: 'Generate',
    modes: ['Sampled', 'Unrecorded']
  },
  hmac: {
    label: 'Message',
    example: '{"event":"test"}',
    button: 'Generate',
    other: 'Sample key',
    second: 'test-only',
    modes: ['SHA-256', 'SHA-384', 'SHA-512'],
    note: 'Use a test key and synthetic messages.'
  },
  'random-bytes': {
    label: 'Byte length (1–4096)',
    example: '32',
    button: 'Generate',
    modes: ['Hex', 'Base64', 'Binary']
  },
  vcard: {
    label: 'Full name',
    example: 'Alex Example',
    button: 'Generate',
    other: 'Email and phone on separate lines',
    second: 'alex@example.org\n+12025550124'
  },
  'email-plus': {
    label: 'Base address',
    example: 'demo@example.org',
    button: 'Generate',
    other: 'Tags, one per line',
    second: 'dev\nnews\nstaging'
  },
  luhn: {
    label: 'Decimal digits',
    example: '7992739871',
    button: 'Generate',
    modes: ['Append digit', 'Verify']
  },
  gtin: { label: '7, 11, 12 or 13 body digits', example: '400638133393', button: 'Generate' },
  'sample-logs': {
    label: 'Count (1–100)',
    example: '3',
    button: 'Generate',
    modes: ['JSON Lines', 'Plain']
  },
  'sample-sql': {
    label: 'Count (1–100)',
    example: '3',
    button: 'Generate',
    other: 'Table name',
    second: 'demo_users'
  },
  'sample-events': {
    label: 'Count (1–100)',
    example: '3',
    button: 'Generate',
    other: 'Start timestamp',
    second: '2027-01-01T09:00:00Z'
  },
  'sample-matrix': {
    label: 'Rows and columns',
    example: '5 4',
    button: 'Generate',
    modes: ['JSON', 'CSV', 'TSV']
  },
  'sample-coordinates': { label: 'Count (1–100)', example: '3', button: 'Generate' },
  'sample-urls': { label: 'Count (1–100)', example: '3', button: 'Generate' },
  'z-scores': {
    label: 'Numbers separated by spaces',
    example: '3 7 8 9 11 13 18',
    button: 'Calculate'
  },
  quartile: {
    label: 'Numbers separated by spaces',
    example: '3 7 8 9 11 13 18',
    button: 'Calculate'
  },
  histogram: {
    label: 'Numbers separated by spaces',
    example: '3 7 8 9 11 13 18',
    button: 'Calculate',
    other: 'Number of buckets',
    second: '4'
  },
  geometric: {
    label: 'Numbers separated by spaces',
    example: '3 7 8 9 11 13 18',
    button: 'Calculate'
  },
  harmonic: {
    label: 'Numbers separated by spaces',
    example: '3 7 8 9 11 13 18',
    button: 'Calculate'
  },
  rms: { label: 'Numbers separated by spaces', example: '3 7 8 9 11 13 18', button: 'Calculate' },
  ema: {
    label: 'Numbers separated by spaces',
    example: '3 7 8 9 11 13 18',
    button: 'Calculate',
    other: 'Alpha (0–1)',
    second: '0.35'
  },
  'series-change': {
    label: 'Numbers separated by spaces',
    example: '3 7 8 9 11 13 18',
    button: 'Calculate'
  },
  'normalize-range': {
    label: 'Numbers separated by spaces',
    example: '3 7 8 9 11 13 18',
    button: 'Calculate'
  },
  correlation: {
    label: 'Numbers separated by spaces',
    example: '3 7 8 9 11 13 18',
    button: 'Calculate',
    other: 'Second series',
    second: '4 6 7 8 10 11 17'
  },
  cosine: {
    label: 'Numbers separated by spaces',
    example: '3 2 1',
    button: 'Calculate',
    other: 'Second vector',
    second: '1 2 3'
  },
  'vector-distance': {
    label: 'Numbers separated by spaces',
    example: '2 0 1',
    button: 'Calculate',
    other: 'Second vector',
    second: '6 1 5'
  },
  'prediction-error': {
    label: 'Actual values',
    example: '3 7 8 9 11 13 18',
    button: 'Calculate',
    other: 'Predictions',
    second: '4 6 7 8 10 11 17'
  },
  confusion: {
    label: 'True positives, false positives, true negatives, false negatives',
    example: '82 9 100 12',
    button: 'Calculate'
  },
  entropy: { label: 'Frequencies', example: '25 25 25 25', button: 'Calculate' },
  'dot-product': {
    label: 'Numbers separated by spaces',
    example: '1 2 3',
    button: 'Calculate',
    other: 'Second vector',
    second: '4 5 6'
  },
  'cross-product': {
    label: 'Numbers separated by spaces',
    example: '1 0 0',
    button: 'Calculate',
    other: 'Second vector',
    second: '0 1 0'
  },
  'polygon-area': {
    label: 'X and Y pairs in polygon order',
    example: '0 0\n6 0\n6 4\n0 4',
    button: 'Calculate'
  },
  coordinate: {
    label: 'X and Y, or radius and angle in degrees',
    example: '3 4',
    button: 'Calculate',
    modes: ['To polar', 'To Cartesian']
  },
  triangle: { label: 'Numbers separated by spaces', example: '3 4 5', button: 'Calculate' },
  complex: {
    label: 'Real A, imaginary A, real B, imaginary B',
    example: '3 2 1 -4',
    button: 'Calculate',
    modes: ['Multiply', 'Divide', 'Add', 'Subtract']
  },
  sequence: {
    label: 'First term, step or ratio, and term count',
    example: '2 3 12',
    button: 'Calculate',
    modes: ['Arithmetic', 'Geometric']
  },
  'byte-align': { label: 'Bytes and alignment', example: '1025 64', button: 'Calculate' },
  'audio-size': {
    label: 'Seconds, sample rate, bits per sample, channels',
    example: '180 48000 16 2',
    button: 'Calculate'
  },
  'video-size-estimate': {
    label: 'Seconds and total megabits per second',
    example: '120 8',
    button: 'Calculate'
  },
  'little-law': {
    label: 'Requests per second and average latency in milliseconds',
    example: '500 120',
    button: 'Calculate'
  },
  'bundle-budget': {
    label: 'Individual asset sizes in bytes',
    example: '19723 8624 4121',
    button: 'Calculate',
    other: 'Budget in bytes',
    second: '40000'
  },
  'cache-size': {
    label: 'Address bits, cache bytes, block bytes, associativity',
    example: '32 32768 64 4',
    button: 'Calculate'
  },
  partition: {
    label: 'Virtual address bits, page size in bytes, bytes per entry',
    example: '32 4096 4',
    button: 'Calculate'
  },
  'resistor-parallel': {
    label: 'Resistances in ohms',
    example: '220 330 1000',
    button: 'Calculate'
  },
  'voltage-divider': {
    label: 'Input volts, upper ohms, lower ohms',
    example: '5 1000 2000',
    button: 'Calculate'
  },
  'rc-time': {
    label: 'Resistance in ohms and capacitance in µF',
    example: '1000 10',
    button: 'Calculate'
  },
  'text-occurrences': {
    label: 'Text',
    example: 'Build the app.\nTest the app.\nShip the app.',
    button: 'Transform',
    other: 'Search text',
    second: 'app',
    modes: ['Exact', 'Ignore case']
  },
  'text-consecutive': { label: 'Text', example: 'a\na\nb\na', button: 'Transform' },
  'text-unique-words': {
    label: 'Text',
    example: 'Build the app.\nTest the app.\nShip the app.',
    button: 'Transform',
    modes: ['Ignore case', 'Exact']
  },
  'text-word-lengths': {
    label: 'Text',
    example: 'Build the app.\nTest the app.\nShip the app.',
    button: 'Transform'
  },
  'text-bigrams': {
    label: 'Text',
    example: 'Build the app.\nTest the app.\nShip the app.',
    button: 'Transform',
    other: 'Sequence length',
    second: '2'
  },
  'word-overlap': {
    label: 'Text',
    example: 'Build the app.\nTest the app.\nShip the app.',
    button: 'Transform',
    other: 'Second text',
    second: 'Test the code.'
  },
  'text-reverse-words': {
    label: 'Text',
    example: 'Build the app.\nTest the app.\nShip the app.',
    button: 'Transform'
  },
  'text-alternating': {
    label: 'Text',
    example: 'Build the app.\nTest the app.\nShip the app.',
    button: 'Transform'
  },
  'text-swapcase': {
    label: 'Text',
    example: 'Build the app.\nTest the app.\nShip the app.',
    button: 'Transform'
  },
  'text-quotes': {
    label: 'Text',
    example: 'Build the app.\nTest the app.\nShip the app.',
    button: 'Transform'
  },
  'text-marks': {
    label: 'Text',
    example: 'Build the app.\nTest the app.\nShip the app.',
    button: 'Transform'
  },
  'text-untag': { label: 'Text', example: 'Thanks @alex #typescript #開発', button: 'Transform' },
  'text-acronyms': {
    label: 'Text',
    example: 'Build a REST API with HTTP and JSON.',
    button: 'Transform'
  },
  'text-delimit': {
    label: 'Text',
    example: 'Build the app.\nTest the app.\nShip the app.',
    button: 'Transform',
    other: 'Separator',
    second: ' · '
  },
  'text-columns': {
    label: 'Text',
    example: 'Ada 92 London\nLin 84 Paris',
    button: 'Transform',
    other: 'One-based column numbers',
    second: '3 1'
  },
  'text-insert': {
    label: 'Lines',
    example: 'Build the app.\nTest the app.\nShip the app.\nDone.',
    button: 'Transform',
    other: 'Group size followed by a newline and the separator',
    second: '2\n---'
  },
  'text-interleave': {
    label: 'Text',
    example: 'one\nthree\nfive',
    button: 'Transform',
    other: 'Second text',
    second: 'two\nfour'
  },
  'text-regex-replace': {
    label: 'Text',
    example: 'Build the app.\nTest the app.\nShip the app.',
    button: 'Transform',
    other: 'Pattern on first line, replacement below',
    second: '(\\w+) the app\n$1 the site',
    modes: ['Global', 'Ignore case', 'Multiline']
  },
  'text-regex-split': {
    label: 'Text',
    example: 'Build the app.\nTest the app.\nShip the app.',
    button: 'Transform',
    other: 'Pattern',
    second: '[.\\s]+'
  },
  'text-mask-regex': {
    label: 'Text',
    example: 'Ada ID-5678 and Bob ID-1234',
    button: 'Transform',
    other: 'Pattern',
    second: 'ID-\\d+'
  },
  'md-fences': { label: 'Text', example: '## Demo\n```js\nconst n = 1\n```', button: 'Transform' },
  'md-frontmatter': {
    label: 'Text',
    example: '---\ntitle: Sample\n---\n# Hello',
    button: 'Transform',
    modes: ['Metadata', 'Body']
  },
  'text-lines-json': {
    label: 'Text',
    example: 'team: Web\nstatus: Ready',
    button: 'Transform',
    modes: ['Colon', 'Equals', 'Tab']
  },
  'text-list-md': {
    label: 'Text',
    example: 'Build the app.\nTest the app.\nShip the app.',
    button: 'Transform',
    modes: ['Bullet', 'Numbered', 'Tasks', 'Quote']
  },
  'text-mirror': { label: 'Text', example: '(abc) [123]', button: 'Transform' },
  'text-charmap': {
    label: 'Text',
    example: 'Build the app.\nTest the app.\nShip the app.',
    button: 'Transform',
    other: 'Source and replacement alphabets on two lines',
    second: 'aeiou\n4310u'
  },
  'text-slice': {
    label: 'Text',
    example: 'Build the app.\nTest the app.\nShip the app.',
    button: 'Transform',
    other: 'Start and exclusive end',
    second: '0 5'
  },
  'text-permute': { label: 'Text', example: 'red green blue', button: 'Transform' },
  'text-trim-indent': {
    label: 'Text',
    example: '    one\n      two\n    three',
    button: 'Transform'
  },
  'text-jsonl': {
    label: 'Text',
    example: '{"id":1,"ready":true}\n{"id":2,"ready":false}',
    button: 'Transform',
    other: 'Field and JSON value on separate lines',
    second: 'ready\ntrue'
  },
  'electric-field': {
    label: 'Input value',
    example: '1',
    button: 'Convert',
    modes: ['V/m', 'kV/m', 'V/cm', 'mV/mm', 'N/C']
  },
  resistivity: {
    label: 'Input value',
    example: '1',
    button: 'Convert',
    modes: ['Ω·m', 'Ω·cm', 'µΩ·cm', 'Ω·mm²/m']
  },
  conductivity: {
    label: 'Input value',
    example: '1',
    button: 'Convert',
    modes: ['S/m', 'S/cm', 'mS/cm', 'µS/cm']
  },
  'current-density': {
    label: 'Input value',
    example: '1',
    button: 'Convert',
    modes: ['A/m²', 'A/cm²', 'A/mm²', 'mA/cm²']
  },
  'surface-charge': {
    label: 'Input value',
    example: '1',
    button: 'Convert',
    modes: ['C/m²', 'mC/m²', 'µC/m²', 'µC/cm²']
  },
  'magnetic-field': {
    label: 'Input value',
    example: '1',
    button: 'Convert',
    modes: ['A/m', 'kA/m', 'A/cm', 'mA/m']
  },
  'thermal-conductivity': {
    label: 'Input value',
    example: '1',
    button: 'Convert',
    modes: ['W/(m·K)', 'mW/(m·K)', 'W/(cm·K)']
  },
  'heat-flux': {
    label: 'Input value',
    example: '1',
    button: 'Convert',
    modes: ['W/m²', 'kW/m²', 'W/cm²', 'mW/cm²']
  },
  'thermal-resistance': {
    label: 'Input value',
    example: '1',
    button: 'Convert',
    modes: ['K/W', 'K/kW', '°C/W', '°F/W']
  },
  'specific-energy': {
    label: 'Input value',
    example: '1',
    button: 'Convert',
    modes: ['J/kg', 'kJ/kg', 'J/g', 'Wh/kg', 'kWh/kg']
  },
  'power-density': {
    label: 'Input value',
    example: '1',
    button: 'Convert',
    modes: ['W/m³', 'kW/m³', 'W/L', 'W/cm³']
  },
  'mass-area': {
    label: 'Input value',
    example: '1',
    button: 'Convert',
    modes: ['g/m²', 'kg/m²', 'g/cm²', 'mg/cm²']
  },
  'linear-density': {
    label: 'Input value',
    example: '1',
    button: 'Convert',
    modes: ['kg/m', 'g/m', 'g/km', 'kg/km']
  },
  'specific-volume': {
    label: 'Input value',
    example: '1',
    button: 'Convert',
    modes: ['m³/kg', 'L/kg', 'mL/g', 'cm³/kg']
  },
  'moment-inertia': {
    label: 'Input value',
    example: '1',
    button: 'Convert',
    modes: ['kg·m²', 'kg·cm²', 'g·cm²', 'g·mm²']
  },
  'surface-tension': {
    label: 'Input value',
    example: '1',
    button: 'Convert',
    modes: ['N/m', 'mN/m', 'dyn/cm', 'N/cm']
  },
  'angular-acceleration': {
    label: 'Input value',
    example: '1',
    button: 'Convert',
    modes: ['rad/s²', 'deg/s²', 'rev/s²', 'rpm/s']
  },
  jerk: {
    label: 'Input value',
    example: '1',
    button: 'Convert',
    modes: ['m/s³', 'mm/s³', 'cm/s³', 'ft/s³']
  },
  wavenumber: {
    label: 'Input value',
    example: '1',
    button: 'Convert',
    modes: ['cycles/m', 'cycles/mm', 'cycles/cm', 'cycles/in']
  },
  'luminance-units': {
    label: 'Input value',
    example: '1',
    button: 'Convert',
    modes: ['cd/m²', 'nit', 'kcd/m²', 'cd/cm²', 'foot-lambert']
  },
  'solid-angle': {
    label: 'Input value',
    example: '1',
    button: 'Convert',
    modes: ['sr', 'msr', 'deg²', 'spat']
  },
  'signal-delay': {
    label: 'Input value',
    example: '1',
    button: 'Convert',
    modes: ['light-second', 'light-millisecond', 'light-microsecond', 'light-nanosecond', 'm', 'km']
  },
  'pixel-count': {
    label: 'Input value',
    example: '1',
    button: 'Convert',
    modes: ['px', 'kpx', 'MP', 'GP']
  },
  throughput: {
    label: 'Input value',
    example: '1',
    button: 'Convert',
    modes: ['req/s', 'req/min', 'req/h', 'req/day']
  },
  'compute-rate': {
    label: 'Input value',
    example: '1',
    button: 'Convert',
    modes: ['FLOP/s', 'kFLOP/s', 'MFLOP/s', 'GFLOP/s', 'TFLOP/s', 'PFLOP/s']
  }
}
