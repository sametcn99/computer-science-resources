// Search metadata stays independent of examples and engines.
export const extraTools = [
  [
    'image-blur',
    'Gaussian blur',
    'Soften image detail with an adjustable blur radius',
    'Images',
    'lab',
    'photon png filter wasm'
  ],
  [
    'image-sharpen',
    'Image sharpener',
    'Enhance edge contrast with a sharpening kernel',
    'Images',
    'lab',
    'photon png filter wasm'
  ],
  [
    'image-denoise',
    'Noise reduction',
    'Smooth local variation in a noisy image',
    'Images',
    'lab',
    'photon png filter wasm'
  ],
  [
    'image-edge',
    'Edge detector',
    'Trace edges with Sobel, Laplace or Prewitt kernels',
    'Images',
    'lab',
    'photon png filter wasm'
  ],
  [
    'image-lines',
    'Directional line detection',
    'Highlight structures along one direction',
    'Images',
    'lab',
    'photon png filter wasm'
  ],
  [
    'image-emboss',
    'Image emboss',
    'Give edges a raised relief effect',
    'Images',
    'lab',
    'photon png filter wasm'
  ],
  [
    'image-channels',
    'RGB channel mixer',
    'Adjust red, green and blue independently',
    'Images',
    'lab',
    'photon png filter wasm'
  ],
  [
    'image-swap',
    'Swap color channels',
    'Exchange two primary channels',
    'Images',
    'lab',
    'photon png filter wasm'
  ],
  [
    'image-channel',
    'Channel viewer',
    'View a single channel as a monochrome image',
    'Images',
    'lab',
    'photon png filter wasm'
  ],
  [
    'image-shift',
    'RGB offset',
    'Offset one channel for a chromatic split',
    'Images',
    'lab',
    'photon png filter wasm'
  ],
  [
    'image-gamma',
    'Gamma correction',
    'Correct gamma separately for each channel',
    'Images',
    'lab',
    'photon png filter wasm'
  ],
  [
    'image-hue',
    'Hue rotation',
    'Shift hue in HSL, HSV or LCh',
    'Images',
    'lab',
    'photon png filter wasm'
  ],
  [
    'image-contrast',
    'Image contrast',
    'Increase or lower contrast',
    'Images',
    'lab',
    'photon png filter wasm'
  ],
  [
    'image-brightness',
    'Image brightness',
    'Apply a signed brightness offset',
    'Images',
    'lab',
    'photon png filter wasm'
  ],
  [
    'image-saturation',
    'Image saturation',
    'Boost or mute color saturation',
    'Images',
    'lab',
    'photon png filter wasm'
  ],
  [
    'image-lightness',
    'Image lightness',
    'Lighten or darken in HSL space',
    'Images',
    'lab',
    'photon png filter wasm'
  ],
  [
    'image-normalize',
    'Auto levels',
    'Normalize the tonal range of a photograph',
    'Images',
    'lab',
    'photon png filter wasm'
  ],
  [
    'image-dither',
    'Dithering',
    'Reduce color depth with error diffusion',
    'Images',
    'lab',
    'photon png filter wasm'
  ],
  [
    'image-posterize',
    'Grayscale posterizer',
    'Quantize an image to a chosen number of gray levels',
    'Images',
    'lab',
    'photon png filter wasm'
  ],
  [
    'image-duotone',
    'Duotone',
    'Map the shadows and highlights to two colors',
    'Images',
    'lab',
    'photon png filter wasm'
  ],
  [
    'image-halftone',
    'Halftone',
    'Create a high-contrast dot pattern',
    'Images',
    'lab',
    'photon png filter wasm'
  ],
  [
    'image-solarize',
    'Solarization',
    'Apply a photographic solarization effect',
    'Images',
    'lab',
    'photon png filter wasm'
  ],
  [
    'image-film',
    'Photo filters',
    'Try film-inspired color presets',
    'Images',
    'lab',
    'photon png filter wasm'
  ],
  [
    'image-stripes',
    'Striped image',
    'Add horizontal or vertical white strips',
    'Images',
    'lab',
    'photon png filter wasm'
  ],
  [
    'image-shear',
    'Image shear',
    'Skew a picture horizontally or vertically',
    'Images',
    'lab',
    'photon png filter wasm'
  ],
  [
    'image-seams',
    'Content-aware resize',
    'Remove low-energy seams to narrow a picture',
    'Images',
    'lab',
    'photon png filter wasm'
  ],
  [
    'image-watermark',
    'Text watermark',
    'Stamp a caption on a local image',
    'Images',
    'lab',
    'photon png filter wasm'
  ],
  [
    'image-oil',
    'Oil painting',
    'Smooth details into patches of color',
    'Images',
    'lab',
    'photon png filter wasm'
  ],
  ['jxl', 'JPEG XL encoder', 'Encode a picture as a JXL file with jSquash', 'Images', 'lab'],
  ['qoi', 'QOI encoder', 'Save pixels in the lossless Quite OK Image format', 'Images', 'lab'],
  ['svg-png', 'SVG to PNG', 'Rasterize a vector at a chosen pixel width', 'Images', 'lab'],
  [
    'svg-density',
    'SVG density set',
    'Export @1x, @2x and @3x PNG assets for an interface',
    'Images',
    'lab'
  ],
  [
    'svg-bounds',
    'SVG content bounds',
    'Measure the drawing and trim unused canvas space',
    'Images',
    'lab'
  ],
  ['image-exif', 'EXIF viewer', 'Read camera, orientation and exposure metadata', 'Images', 'lab'],
  [
    'image-strip',
    'Image metadata remover',
    'Rebuild a still picture from pixels and discard original tags',
    'Images',
    'lab'
  ],
  [
    'image-diff',
    'Pixel difference',
    'Compare two pictures and highlight changed pixels',
    'Images',
    'lab'
  ],
  [
    'pdf-text',
    'PDF to text',
    'Extract selectable text from pages without OCR',
    'Files',
    'lab',
    'pdfium wasm'
  ],
  [
    'pdf-search',
    'Search a PDF',
    'Find matching lines in a page range',
    'Files',
    'lab',
    'pdfium wasm'
  ],
  [
    'pdf-info',
    'PDF page inspector',
    'Check page dimensions and embedded object counts',
    'Files',
    'lab',
    'pdfium wasm'
  ],
  [
    'pdf-jpeg',
    'PDF to JPEG',
    'Export selected pages as JPEG pictures',
    'Files',
    'lab',
    'pdfium wasm'
  ],
  [
    'pdf-webp',
    'PDF to WebP',
    'Create compact page images for the web',
    'Files',
    'lab',
    'pdfium wasm'
  ],
  ['pdf-merge', 'Merge PDFs', 'Combine up to eight PDF files in selection order', 'Files', 'lab'],
  ['pdf-split', 'Split PDF', 'Download individual pages or a ZIP archive', 'Files', 'lab'],
  ['pdf-extract', 'Extract PDF pages', 'Pick and reorder pages in a new document', 'Files', 'lab'],
  ['pdf-remove', 'Remove PDF pages', 'Keep all pages except a selection', 'Files', 'lab'],
  ['pdf-rotate', 'Rotate PDF pages', 'Turn selected pages clockwise', 'Files', 'lab'],
  ['pdf-number', 'PDF page numbers', 'Add page numbers and an optional total', 'Files', 'lab'],
  ['pdf-watermark', 'PDF watermark', 'Print a translucent label across each page', 'Files', 'lab'],
  ['pdf-crop', 'Crop PDF margins', 'Inset the visible page area by equal margins', 'Files', 'lab'],
  [
    'pdf-metadata',
    'PDF metadata',
    'List document properties or change title and author',
    'Files',
    'lab'
  ],
  [
    'pdf-forms',
    'PDF form inspector',
    'Filter interactive fields by name and see their types',
    'Files',
    'lab'
  ],
  [
    'pdf-flatten',
    'Flatten PDF forms',
    'Turn current form fields into page content',
    'Files',
    'lab'
  ],
  [
    'pdf-blank',
    'Blank PDF generator',
    'Create a document with a chosen paper size',
    'Files',
    'lab'
  ],
  ['images-pdf', 'Images to PDF', 'Place pictures on separate pages of a PDF', 'Files', 'lab'],
  [
    'hash-multi',
    'Multi-hash calculator',
    'Compare SHA-2, SHA-3, BLAKE and non-cryptographic checksums',
    'Files',
    'lab',
    'checksum hash wasm'
  ],
  [
    'hash-verify',
    'Verify a checksum',
    'Match a file or text against an expected hexadecimal digest',
    'Files',
    'lab',
    'checksum hash wasm'
  ],
  [
    'hash-blake',
    'BLAKE digest',
    'Calculate a BLAKE3, BLAKE2s or BLAKE2b digest',
    'Files',
    'lab',
    'checksum hash wasm'
  ],
  [
    'hash-sha3',
    'SHA-3 digest',
    'Generate a SHA-3 checksum in four lengths',
    'Files',
    'lab',
    'checksum hash wasm'
  ],
  [
    'hash-xx',
    'xxHash',
    'Compute fast non-cryptographic content fingerprints',
    'Files',
    'lab',
    'checksum hash wasm'
  ],
  [
    'hash-sri',
    'Subresource integrity',
    'Build a Base64 SRI attribute for a script or stylesheet',
    'Files',
    'lab',
    'checksum hash wasm'
  ],
  [
    'hash-manifest',
    'Checksum manifest',
    'Generate a digest list for local files',
    'Files',
    'lab',
    'checksum hash wasm'
  ],
  [
    'file-duplicates',
    'Duplicate file finder',
    'Group identical files by length and BLAKE3',
    'Files',
    'lab',
    'checksum hash wasm'
  ],
  [
    'hash-chunks',
    'Chunk checksums',
    'Fingerprint consecutive byte ranges for file comparison',
    'Files',
    'lab',
    'checksum hash wasm'
  ],
  ['brotli', 'Brotli compressor', 'Compress text or files to a .br download', 'Files', 'lab'],
  ['unbrotli', 'Brotli decompressor', 'Restore a Brotli stream up to 16 MB', 'Files', 'lab'],
  [
    'brotli-budget',
    'Transfer size comparison',
    'Measure raw, gzip and Brotli payload sizes',
    'Files',
    'lab'
  ],
  [
    'jq',
    'jq playground',
    'Filter and transform JSON with jq in WebAssembly',
    'Data',
    'lab',
    'wasm filter query json'
  ],
  [
    'ndjson-group',
    'Group JSON Lines',
    'Collect records by a field and count each group',
    'Data',
    'lab',
    'wasm filter query json'
  ],
  [
    'json-walk',
    'JSON value transformer',
    'Apply jq to every scalar in a nested document',
    'Data',
    'lab',
    'wasm filter query json'
  ],
  [
    'json-leaves',
    'JSON leaf table',
    'Export nested values and typed paths as TSV',
    'Data',
    'lab',
    'wasm filter query json'
  ],
  ['json-path', 'JSONPath tester', 'Query nested JSON with RFC 9535 filters', 'Data', 'lab'],
  ['jmespath', 'JMESPath tester', 'Project fields and filter API results', 'Data', 'lab'],
  [
    'json-validate',
    'JSON Schema validator',
    'Validate JSON and locate errors against a supplied schema',
    'Data',
    'lab'
  ],
  [
    'msgpack',
    'MessagePack ↔ JSON',
    'Encode or decode MessagePack as hexadecimal bytes',
    'Data',
    'lab'
  ],
  ['cbor', 'CBOR ↔ JSON', 'Encode or decode CBOR as hexadecimal bytes', 'Data', 'lab'],
  [
    'color-spaces',
    'Modern color converter',
    'Translate CSS colors to OKLCH, OKLab, Lab, LCh or P3',
    'Design',
    'lab',
    'oklch culori palette'
  ],
  [
    'color-distance',
    'Color difference',
    'Calculate perceptual distance with CIEDE2000',
    'Design',
    'lab',
    'oklch culori palette'
  ],
  [
    'color-name',
    'Closest CSS color',
    'Find the nearest named CSS color by perceptual distance',
    'Design',
    'lab',
    'oklch culori palette'
  ],
  [
    'color-gamut',
    'Gamut checker',
    'Test colors against sRGB, P3 and Rec. 2020',
    'Design',
    'lab',
    'oklch culori palette'
  ],
  [
    'color-blind',
    'Color vision simulator',
    'Preview a palette with simulated color vision deficiencies',
    'Design',
    'lab',
    'oklch culori palette'
  ],
  [
    'color-matrix',
    'Contrast matrix',
    'Compare every foreground and background pair',
    'Design',
    'lab',
    'oklch culori palette'
  ],
  [
    'color-sort',
    'Palette sorter',
    'Order swatches by hue, chroma or lightness',
    'Design',
    'lab',
    'oklch culori palette'
  ],
  [
    'palette-svg',
    'SVG swatch sheet',
    'Export labeled color swatches as a vector graphic',
    'Design',
    'lab',
    'oklch culori palette'
  ],
  [
    'palette-tokens',
    'Design token exporter',
    'Export a numbered palette as Tailwind, Sass or JSON tokens',
    'Design',
    'lab',
    'oklch culori palette'
  ],
  [
    'color-rgb565',
    'RGB565 converter',
    'Pack CSS colors into 16-bit display values and back',
    'Design',
    'lab',
    'oklch culori palette'
  ],
  [
    'color-ansi',
    'ANSI 256 colors',
    'Match a palette to xterm color codes',
    'Design',
    'lab',
    'oklch culori palette'
  ],
  [
    'color-mix-css',
    'CSS color-mix',
    'Build a color-mix declaration and calculate its fallback',
    'Design',
    'lab',
    'oklch culori palette'
  ],
  [
    'color-blend',
    'Blend mode preview',
    'Calculate the result of a layer over a base color',
    'Design',
    'lab',
    'oklch culori palette'
  ],
  ['zip-create', 'Create ZIP', 'Package local files together in one ZIP', 'Files', 'lab', 'bytes'],
  [
    'file-split',
    'Split a file',
    'Download numbered parts packed into a ZIP',
    'Files',
    'lab',
    'bytes'
  ],
  [
    'file-join',
    'Join files',
    'Concatenate binary files in selection order',
    'Files',
    'lab',
    'bytes'
  ],
  [
    'file-slice',
    'Byte range extractor',
    'Save a byte range using zero-based offsets',
    'Files',
    'lab',
    'bytes'
  ],
  [
    'file-patch',
    'Replace file bytes',
    'Write hexadecimal bytes at an exact offset in a copy',
    'Files',
    'lab',
    'bytes'
  ],
  [
    'file-compare',
    'Binary diff',
    'Find differing bytes and their offsets',
    'Files',
    'lab',
    'bytes'
  ],
  [
    'file-array',
    'File to byte array',
    'Create a C, JavaScript, Rust or Python source literal',
    'Files',
    'lab',
    'bytes'
  ],
  [
    'hex-file',
    'Hex to file',
    'Turn a hexadecimal dump into a binary file',
    'Files',
    'lab',
    'bytes'
  ],
  [
    'charset',
    'Character set decoder',
    'Decode file bytes with an explicit text encoding',
    'Files',
    'lab',
    'bytes'
  ],
  [
    'file-search',
    'Search binary data',
    'Find a UTF-8 or hex sequence and report byte offsets',
    'Files',
    'lab',
    'bytes'
  ],
  [
    'gzip-open',
    'Open gzip',
    'Decompress a .gz file with a bounded local stream',
    'Files',
    'lab',
    'bytes'
  ],
  [
    'video-size',
    'Resize video',
    'Fit a short video to a target width',
    'Files',
    'lab',
    'ffmpeg wasm silent clip webm'
  ],
  [
    'video-crop',
    'Crop video',
    'Cut a centered square or a custom aspect ratio',
    'Files',
    'lab',
    'ffmpeg wasm silent clip webm'
  ],
  [
    'video-rotate',
    'Rotate video',
    'Turn a clip clockwise or counterclockwise',
    'Files',
    'lab',
    'ffmpeg wasm silent clip webm'
  ],
  [
    'video-flip',
    'Mirror video',
    'Flip a clip vertically or horizontally',
    'Files',
    'lab',
    'ffmpeg wasm silent clip webm'
  ],
  [
    'video-speed',
    'Change video speed',
    'Speed up or slow down the picture track',
    'Files',
    'lab',
    'ffmpeg wasm silent clip webm'
  ],
  [
    'video-fps',
    'Frame rate converter',
    'Resample a short clip to a fixed frame rate',
    'Files',
    'lab',
    'ffmpeg wasm silent clip webm'
  ],
  [
    'video-reverse',
    'Reverse video',
    'Play a short sequence backwards at 12 fps',
    'Files',
    'lab',
    'ffmpeg wasm silent clip webm'
  ],
  [
    'video-grayscale',
    'Black and white video',
    'Remove color from a short clip',
    'Files',
    'lab',
    'ffmpeg wasm silent clip webm'
  ],
  [
    'video-compress',
    'Compress video',
    'Compare WebM quality and target bitrates',
    'Files',
    'lab',
    'ffmpeg wasm silent clip webm'
  ],
  [
    'video-contact',
    'Video contact sheet',
    'Arrange frames from a clip into a PNG storyboard',
    'Files',
    'lab',
    'ffmpeg wasm silent clip webm'
  ],
  [
    'video-mp4',
    'WebM to MP4',
    'Export silent H.264 video for compatible players',
    'Files',
    'lab',
    'ffmpeg wasm silent clip webm'
  ],
  [
    'gif-video',
    'GIF to WebM',
    'Turn an animated GIF into a compact silent video',
    'Files',
    'lab',
    'ffmpeg wasm silent clip webm'
  ],
  [
    'audio-convert',
    'Audio converter',
    'Extract a track as WAV, MP3, FLAC or Opus',
    'Files',
    'lab',
    'ffmpeg wasm audio mp3 wav'
  ],
  [
    'audio-trim',
    'Cut audio',
    'Export a selected time range as PCM WAV',
    'Files',
    'lab',
    'ffmpeg wasm audio mp3 wav'
  ],
  [
    'audio-speed',
    'Audio speed',
    'Change tempo while preserving pitch',
    'Files',
    'lab',
    'ffmpeg wasm audio mp3 wav'
  ],
  [
    'audio-volume',
    'Audio gain',
    'Apply a volume adjustment in decibels',
    'Files',
    'lab',
    'ffmpeg wasm audio mp3 wav'
  ],
  [
    'audio-channels',
    'Channel mixer',
    'Downmix to mono or duplicate mono to stereo',
    'Files',
    'lab',
    'ffmpeg wasm audio mp3 wav'
  ],
  [
    'audio-rate',
    'Audio resampler',
    'Change sample rate for speech or playback',
    'Files',
    'lab',
    'ffmpeg wasm audio mp3 wav'
  ],
  [
    'audio-denoise',
    'Audio denoiser',
    'Reduce stationary background noise with an FFT filter',
    'Files',
    'lab',
    'ffmpeg wasm audio mp3 wav'
  ],
  [
    'audio-fade',
    'Audio fade',
    'Fade a recording in, out or both',
    'Files',
    'lab',
    'ffmpeg wasm audio mp3 wav'
  ],
  [
    'audio-reverse',
    'Reverse audio',
    'Reverse the order of samples in an excerpt',
    'Files',
    'lab',
    'ffmpeg wasm audio mp3 wav'
  ],
  [
    'audio-eq',
    'Audio frequency filter',
    'Cut low rumble or high-frequency content',
    'Files',
    'lab',
    'ffmpeg wasm audio mp3 wav'
  ],
  [
    'audio-wave',
    'Waveform viewer',
    'Render the amplitude of a clip as a PNG',
    'Files',
    'lab',
    'ffmpeg wasm audio mp3 wav'
  ],
  [
    'audio-spectrum',
    'Audio spectrogram',
    'Plot frequency energy over time as a PNG',
    'Files',
    'lab',
    'ffmpeg wasm audio mp3 wav'
  ],
  [
    'audio-compress',
    'MP3 compressor',
    'Set the bitrate for a short MP3 export',
    'Files',
    'lab',
    'ffmpeg wasm audio mp3 wav'
  ],
  [
    'source-outline',
    'Code outline',
    'Jump to named declarations in a syntax tree',
    'Code',
    'lab',
    'wasm parser tree sitter'
  ],
  [
    'source-tokens',
    'Token explorer',
    'Inspect leaf tokens and source positions',
    'Code',
    'lab',
    'wasm parser tree sitter'
  ],
  [
    'source-identifiers',
    'Identifier frequency',
    'Rank names and jump to the first occurrence',
    'Code',
    'lab',
    'wasm parser tree sitter'
  ],
  [
    'source-strings',
    'String literal extractor',
    'Locate strings by syntax instead of a regular expression',
    'Code',
    'lab',
    'wasm parser tree sitter'
  ],
  [
    'source-comments',
    'Comment finder',
    'Locate comments and jump to the source line',
    'Code',
    'lab',
    'wasm parser tree sitter'
  ],
  [
    'source-imports',
    'Import finder',
    'List import and include statements in a source file',
    'Code',
    'lab',
    'wasm parser tree sitter'
  ],
  [
    'source-calls',
    'Call explorer',
    'Locate calls and constructors in source code',
    'Code',
    'lab',
    'wasm parser tree sitter'
  ],
  [
    'source-complexity',
    'Syntax metrics',
    'Count nodes, nesting, branches and loops',
    'Code',
    'lab',
    'wasm parser tree sitter'
  ],
  [
    'source-shape',
    'Node histogram',
    'Rank syntax node kinds and their occurrence counts',
    'Code',
    'lab',
    'wasm parser tree sitter'
  ],
  [
    'source-sexpr',
    'Syntax S-expression',
    'Print a compact tree of named nodes',
    'Code',
    'lab',
    'wasm parser tree sitter'
  ],
  [
    'code-modules',
    'Module converter',
    'Transform ECMAScript modules to CommonJS, IIFE or ESM',
    'Code',
    'lab',
    'esbuild wasm'
  ],
  [
    'code-target',
    'JavaScript compatibility',
    'Lower modern syntax to a specified ECMAScript target',
    'Code',
    'lab',
    'esbuild wasm'
  ],
  [
    'code-source-map',
    'Source map generator',
    'Download generated code and a matching external source map',
    'Code',
    'lab',
    'esbuild wasm'
  ],
  [
    'code-validate',
    'JavaScript syntax checker',
    'Check syntax without running a script',
    'Code',
    'lab',
    'esbuild wasm'
  ],
  [
    'code-clean',
    'Remove debug statements',
    'Drop console calls and debugger statements',
    'Code',
    'lab',
    'esbuild wasm'
  ],
  [
    'code-ascii',
    'ASCII code emitter',
    'Escape non-ASCII source where supported by esbuild',
    'Code',
    'lab',
    'esbuild wasm'
  ],
  [
    'css-compat',
    'CSS compatibility',
    'Transform modern CSS for a target browser version',
    'Code',
    'lab',
    'esbuild wasm'
  ],
  [
    'css-modules',
    'CSS Modules compiler',
    'Scope local selectors and minify generated CSS',
    'Code',
    'lab',
    'esbuild wasm'
  ],
  [
    'barcode-create',
    'Linear barcode generator',
    'Write Code 128, Code 39, Code 93 or ITF',
    'Create',
    'lab',
    'zxing wasm barcode'
  ],
  [
    'retail-code',
    'EAN and UPC generator',
    'Encode a retail product number',
    'Create',
    'lab',
    'zxing wasm barcode'
  ],
  [
    'matrix-create',
    'Data Matrix generator',
    'Encode compact labels for small parts',
    'Create',
    'lab',
    'zxing wasm barcode'
  ],
  [
    'aztec-create',
    'Aztec code generator',
    'Create a bullseye-style matrix code',
    'Create',
    'lab',
    'zxing wasm barcode'
  ],
  [
    'pdf417',
    'PDF417 generator',
    'Encode text as a stacked barcode',
    'Create',
    'lab',
    'zxing wasm barcode'
  ],
  [
    'qr-wifi',
    'Wi-Fi QR code',
    'Generate an offline connection card',
    'Create',
    'lab',
    'zxing wasm barcode'
  ],
  [
    'qr-contact',
    'Contact QR code',
    'Create a vCard QR from contact details',
    'Create',
    'lab',
    'zxing wasm barcode'
  ],
  [
    'qr-batch',
    'Batch QR codes',
    'Generate a ZIP from one short message per line',
    'Create',
    'lab',
    'zxing wasm barcode'
  ],
  [
    'sqlite-query',
    'SQLite query',
    'Run a read-only SELECT against a local database',
    'Data',
    'lab',
    'wasm db sqlite3'
  ],
  [
    'sqlite-columns',
    'SQLite columns',
    'Inspect declared types, defaults and primary keys',
    'Data',
    'lab',
    'wasm db sqlite3'
  ],
  [
    'sqlite-foreign',
    'SQLite relationships',
    'Show foreign keys and their update and delete rules',
    'Data',
    'lab',
    'wasm db sqlite3'
  ],
  [
    'sqlite-indexes',
    'SQLite indexes',
    'List index names and their indexed columns',
    'Data',
    'lab',
    'wasm db sqlite3'
  ],
  [
    'sqlite-integrity',
    'SQLite integrity check',
    'Run a structural check on a database copy',
    'Data',
    'lab',
    'wasm db sqlite3'
  ],
  [
    'sqlite-stats',
    'SQLite space usage',
    'Measure page size, free pages and database capacity',
    'Data',
    'lab',
    'wasm db sqlite3'
  ],
  [
    'sqlite-export',
    'Export SQLite table',
    'Save up to 10,000 rows as CSV or JSON',
    'Data',
    'lab',
    'wasm db sqlite3'
  ],
  [
    'sqlite-explain',
    'SQLite bytecode',
    'Inspect the virtual machine instructions for a query',
    'Data',
    'lab',
    'wasm db sqlite3'
  ],
  [
    'graph-order',
    'Topological sort',
    'Schedule directed dependencies into parallel rounds',
    'Code',
    'lab',
    'graphviz dot wasm directed graph'
  ],
  [
    'graph-path',
    'Shortest path',
    'Find a route between two vertices in an unweighted graph',
    'Code',
    'lab',
    'graphviz dot wasm directed graph'
  ],
  [
    'graph-scc',
    'Strongly connected components',
    'Find groups of mutually reachable vertices',
    'Code',
    'lab',
    'graphviz dot wasm directed graph'
  ],
  [
    'graph-degree',
    'Graph degrees',
    'List incoming and outgoing edges per vertex',
    'Code',
    'lab',
    'graphviz dot wasm directed graph'
  ],
  [
    'graph-matrix',
    'Adjacency matrix',
    'Convert directed edges to a binary matrix',
    'Code',
    'lab',
    'graphviz dot wasm directed graph'
  ],
  [
    'graph-reach',
    'Transitive closure',
    'List all reachable destinations for each node',
    'Code',
    'lab',
    'graphviz dot wasm directed graph'
  ],
  [
    'graph-components',
    'Connected components',
    'Find disconnected groups ignoring edge direction',
    'Code',
    'lab',
    'graphviz dot wasm directed graph'
  ],
  [
    'graph-reverse',
    'Transpose graph',
    'Reverse every edge and export the new adjacency list',
    'Code',
    'lab',
    'graphviz dot wasm directed graph'
  ],
  [
    'graph-bipartite',
    'Bipartite test',
    'Find two independent sets or report a conflict',
    'Code',
    'lab',
    'graphviz dot wasm directed graph'
  ],
  [
    'graph-sources',
    'Graph sources and sinks',
    'Identify roots, terminal vertices and isolated nodes',
    'Code',
    'lab',
    'graphviz dot wasm directed graph'
  ],
  [
    'graph-rank',
    'PageRank sandbox',
    'Estimate node importance with damped random walks',
    'Code',
    'lab',
    'graphviz dot wasm directed graph'
  ],
  [
    'graph-dot',
    'Adjacency list to DOT',
    'Turn edge lists into reusable Graphviz source',
    'Code',
    'lab',
    'graphviz dot wasm directed graph'
  ],
  [
    'wat-format',
    'WAT formatter',
    'Normalize WebAssembly text and fold expressions',
    'Code',
    'lab',
    'wasm webassembly wabt'
  ],
  [
    'wat-validate',
    'WAT validator',
    'Resolve symbols and type-check a module without running it',
    'Code',
    'lab',
    'wasm webassembly wabt'
  ],
  [
    'wat-base64',
    'WAT to Base64',
    'Compile a module and copy its encoded binary',
    'Code',
    'lab',
    'wasm webassembly wabt'
  ],
  [
    'wasm-sections',
    'WebAssembly sections',
    'Measure section offsets and payload sizes in a module',
    'Code',
    'lab',
    'wasm webassembly wabt'
  ],
  [
    'wasm-compact',
    'Strip Wasm metadata',
    'Remove custom sections and validate the resulting module',
    'Code',
    'lab',
    'wasm webassembly wabt'
  ],
  ['json-go', 'JSON to Go', 'Generate nested Go structs with JSON tags', 'Data', 'models'],
  ['json-rust', 'JSON to Rust', 'Generate Serde structs with renamed fields', 'Data', 'models'],
  ['json-python', 'JSON to Python', 'Create Pydantic models with type hints', 'Data', 'models'],
  ['json-java', 'JSON to Java', 'Infer record declarations for Java 17+', 'Data', 'models'],
  ['json-kotlin', 'JSON to Kotlin', 'Build nested Kotlin data classes', 'Data', 'models'],
  [
    'json-csharp',
    'JSON to C#',
    'Create C# records with JsonPropertyName attributes',
    'Data',
    'models'
  ],
  ['json-swift', 'JSON to Swift', 'Generate Swift Codable structures', 'Data', 'models'],
  ['json-graphql', 'JSON to GraphQL', 'Infer GraphQL object and list types', 'Data', 'models'],
  [
    'json-zod',
    'JSON to Zod',
    'Generate runtime validation schemas for TypeScript',
    'Data',
    'models'
  ],
  [
    'json-jsdoc',
    'JSON to JSDoc',
    'Write nested @typedef and @property annotations',
    'Data',
    'models'
  ],
  ['json-flow', 'JSON to Flow', 'Generate exact Flow object types', 'Data', 'models'],
  [
    'json-proto',
    'JSON to Protobuf',
    'Infer proto3 messages with numbered fields',
    'Data',
    'models'
  ],
  [
    'json-ddl',
    'JSON to SQL schema',
    'Draft a PostgreSQL table with typed columns and JSONB',
    'Data',
    'models'
  ],
  [
    'json-bigquery',
    'JSON to BigQuery',
    'Infer nested and repeated BigQuery table fields',
    'Data',
    'models'
  ],
  [
    'json-dart',
    'JSON to Dart',
    'Generate immutable Dart classes with named constructors',
    'Data',
    'models'
  ],
  [
    'json-scala',
    'JSON to Scala',
    'Infer Scala case classes from a sample object',
    'Data',
    'models'
  ],
  [
    'csv-pivot',
    'CSV pivot table',
    'Group by two dimensions and aggregate each cell',
    'Data',
    'grid'
  ],
  [
    'csv-fill',
    'Fill missing values',
    'Fill blank fields with a constant or neighboring values',
    'Data',
    'grid'
  ],
  ['csv-rename', 'Rename CSV columns', 'Apply a JSON mapping to header names', 'Data', 'grid'],
  [
    'csv-math',
    'CSV column arithmetic',
    'Add a result column from two numeric fields',
    'Data',
    'grid'
  ],
  [
    'csv-combine',
    'Combine CSV columns',
    'Append a joined field built from selected columns',
    'Data',
    'grid'
  ],
  [
    'csv-split-field',
    'Split a CSV field',
    'Expand delimited values into new columns',
    'Data',
    'grid'
  ],
  ['csv-types', 'CSV type inference', 'Suggest column types and count nulls', 'Data', 'grid'],
  ['csv-ddl', 'CSV to SQL schema', 'Infer SQL column types and nullability', 'Data', 'grid'],
  ['csv-yaml', 'CSV to YAML', 'Convert rows to YAML mappings with string values', 'Data', 'grid'],
  [
    'csv-fixed',
    'CSV to fixed width',
    'Pad each field to its maximum character width',
    'Data',
    'grid'
  ],
  [
    'fixed-csv',
    'Fixed width to CSV',
    'Parse records at fixed character boundaries',
    'Data',
    'grid'
  ],
  ['csv-wiki', 'CSV to MediaWiki', 'Build an escaped wikitable with header cells', 'Data', 'grid'],
  ['csv-sample', 'Sample CSV rows', 'Randomly select records without replacement', 'Data', 'grid'],
  [
    'csv-blank-columns',
    'Drop empty CSV columns',
    'Discard columns without any populated values',
    'Data',
    'grid'
  ],
  [
    'csv-diff',
    'Compare CSV tables',
    'Find changed, added and removed records by first-column key',
    'Data',
    'grid'
  ],
  [
    'csv-geo',
    'CSV to GeoJSON',
    'Build a FeatureCollection from latitude and longitude columns',
    'Data',
    'grid'
  ],
  [
    'geo-csv',
    'GeoJSON to CSV',
    'Expand point features and their properties into a table',
    'Data',
    'grid'
  ],
  [
    'csv-matrix',
    'CSV correlation matrix',
    'Measure Pearson correlation across numeric columns',
    'Data',
    'grid'
  ],
  [
    'csv-stack',
    'Stack CSV by header',
    'Combine rows even when header order and fields differ',
    'Data',
    'grid'
  ],
  [
    'csv-explode',
    'Expand CSV lists',
    'Turn values within a cell into separate records',
    'Data',
    'grid'
  ],
  ['base58', 'Base58', 'Convert UTF-8 using the Bitcoin Base58 alphabet', 'Encoding', 'wire'],
  [
    'base36',
    'Base36 text',
    'Encode or decode a string of UTF-8 bytes in Base36',
    'Encoding',
    'wire'
  ],
  ['base32hex', 'Base32hex', 'Use the extended hexadecimal Base32 alphabet', 'Encoding', 'wire'],
  ['crockford', 'Crockford Base32', 'Use a human-readable Base32 alphabet', 'Encoding', 'wire'],
  ['base45', 'Base45', 'Encode and decode compact Base45 QR payloads', 'Encoding', 'wire'],
  ['ascii85', 'Ascii85', 'Convert UTF-8 to Adobe-style Base85 text', 'Encoding', 'wire'],
  ['z85', 'Z85', 'Convert 4-byte blocks using the ZeroMQ alphabet', 'Encoding', 'wire'],
  [
    'base64-hex',
    'Base64 ↔ hex',
    'Translate arbitrary bytes without a text conversion',
    'Encoding',
    'wire'
  ],
  [
    'base32-64',
    'Base32 ↔ Base64',
    'Switch binary payloads between two alphabets',
    'Encoding',
    'wire'
  ],
  [
    'unicode-points',
    'Unicode decimal values',
    'Convert characters to decimal Unicode scalar values',
    'Encoding',
    'wire'
  ],
  ['utf32', 'UTF-32 bytes', 'Encode or decode UTF-32 big-endian byte groups', 'Encoding', 'wire'],
  [
    'varint',
    'Unsigned varint',
    'Encode integers as unsigned LEB128 bytes and back',
    'Encoding',
    'wire'
  ],
  [
    'zigzag',
    'ZigZag integers',
    'Map signed integers to unsigned integers and back',
    'Encoding',
    'wire'
  ],
  [
    'json-pointer-token',
    'JSON Pointer token',
    'Escape slash and tilde inside a single path token',
    'Encoding',
    'wire'
  ],
  [
    'mime-word',
    'MIME encoded word',
    'Convert a short email subject to a UTF-8 Base64 word',
    'Encoding',
    'wire'
  ],
  [
    'netstring',
    'Netstring',
    'Prefix a UTF-8 message with its exact byte count',
    'Encoding',
    'wire'
  ],
  [
    'sql-quote',
    'SQL string escaper',
    'Quote a standard SQL string by doubling apostrophes',
    'Encoding',
    'wire'
  ],
  [
    'shell-quote',
    'Shell argument escaper',
    'Quote one literal argument for a POSIX shell',
    'Encoding',
    'wire'
  ],
  [
    'csv-escape',
    'CSV field escaper',
    'Quote a single field with embedded double quotes',
    'Encoding',
    'wire'
  ],
  [
    'css-escape',
    'CSS identifier escape',
    'Escape punctuation, leading digits and whitespace',
    'Encoding',
    'wire'
  ],
  [
    'utf8-size',
    'Encoding overhead',
    'Compare UTF-8, UTF-16, Base64, hex and percent sizes',
    'Encoding',
    'wire'
  ],
  ['curl-fetch', 'cURL to Fetch', 'Build JavaScript for a sample request', 'Web', 'requests'],
  ['curl-python', 'cURL to Python', 'Generate a Python requests snippet', 'Web', 'requests'],
  ['curl-http', 'cURL to HTTP', 'Review an HTTP/1.1 request as plain text', 'Web', 'requests'],
  ['curl-json', 'cURL to JSON', 'Extract a URL, method, headers and payload', 'Web', 'requests'],
  ['http-curl', 'HTTP to cURL', 'Turn an HTTP/1.1 request into a shell command', 'Web', 'requests'],
  ['http-fetch', 'HTTP to Fetch', 'Convert a raw request to browser JavaScript', 'Web', 'requests'],
  [
    'http-parts',
    'HTTP message inspector',
    'Separate the start line, repeated headers and body',
    'Web',
    'requests'
  ],
  [
    'http-builder',
    'HTTP request builder',
    'Assemble an HTTP message from a URL and body',
    'Web',
    'requests'
  ],
  [
    'graphql-request',
    'GraphQL to cURL',
    'Prepare a GraphQL POST with JSON variables',
    'Web',
    'requests'
  ],
  [
    'har-report',
    'HAR waterfall summary',
    'Rank request durations and response sizes without query strings',
    'Web',
    'requests'
  ],
  [
    'accept-language',
    'Accept-Language parser',
    'Rank preferred languages and show quality weights',
    'Web',
    'requests'
  ],
  [
    'cache-directives',
    'Cache-Control parser',
    'Read directives and express cache durations in seconds and hours',
    'Web',
    'requests'
  ],
  [
    'url-diff',
    'Compare URLs',
    'Find different URL components and repeated query values',
    'Web',
    'requests'
  ],
  [
    'url-sort',
    'Sort query parameters',
    'Sort parameter names while retaining repeated values',
    'Web',
    'requests'
  ],
  [
    'url-append',
    'URL query builder',
    'Append one or more JSON query fields to a URL',
    'Web',
    'requests'
  ],
  [
    'url-template',
    'URL template expander',
    'Replace simple {key} placeholders with encoded values',
    'Web',
    'requests'
  ],
  [
    'data-attributes',
    'HTML dataset converter',
    'Map data-* names to DOM dataset keys and back',
    'Web',
    'requests'
  ],
  [
    'disposition',
    'Download header builder',
    'Create an attachment or inline filename header',
    'Web',
    'requests'
  ],
  [
    'basic-link',
    'Link header builder',
    'Declare next, previous, canonical or preload URLs',
    'Web',
    'requests'
  ],
  ['form-body', 'JSON to HTML form', 'Create a form from flat sample fields', 'Web', 'requests'],
  [
    'http-status',
    'HTTP status lookup',
    'Find common status codes by number or reason phrase',
    'Web',
    'requests'
  ],
  [
    'semver-compare',
    'Version comparison',
    'Compare two releases with SemVer precedence',
    'Code',
    'devops'
  ],
  [
    'semver-bump',
    'Version increment',
    'Calculate the next release or prerelease',
    'Code',
    'devops'
  ],
  ['semver-range', 'Version range tester', 'Test versions against an npm range', 'Code', 'devops'],
  ['semver-sort', 'Version sorter', 'Sort releases with prerelease awareness', 'Code', 'devops'],
  [
    'semver-intersect',
    'Dependency range overlap',
    'Check whether two npm version ranges overlap',
    'Code',
    'devops'
  ],
  [
    'package-diff',
    'Dependency diff',
    'Compare direct dependencies across two package.json files',
    'Code',
    'devops'
  ],
  [
    'package-scripts',
    'Package scripts',
    'List package.json script names and commands',
    'Code',
    'devops'
  ],
  [
    'package-ranges',
    'Dependency ranges',
    'Group npm requirements and show their minimum versions',
    'Code',
    'devops'
  ],
  [
    'env-example',
    'Generate .env.example',
    'Keep environment names and comments while clearing values',
    'Code',
    'devops'
  ],
  [
    'env-compare',
    'Compare .env keys',
    'Find missing and extra configuration variables by name',
    'Code',
    'devops'
  ],
  [
    'json-env',
    'JSON to dotenv',
    'Quote scalar configuration values for a .env file',
    'Code',
    'devops'
  ],
  [
    'env-export',
    'Shell exports',
    'Write literal POSIX exports from flat JSON settings',
    'Code',
    'devops'
  ],
  [
    'git-stats',
    'Git diff statistics',
    'Count inserted and deleted lines per unified diff file',
    'Code',
    'devops'
  ],
  [
    'conflict',
    'Git conflict resolver',
    'Choose one side of Git conflict markers in a text sample',
    'Code',
    'devops'
  ],
  [
    'git-conventional',
    'Commit message checker',
    'Parse a Conventional Commits header and breaking changes',
    'Code',
    'devops'
  ],
  [
    'diff-paths',
    'Changed paths',
    'Extract affected file paths from a standard Git patch',
    'Code',
    'devops'
  ],
  [
    'image-reference',
    'Container image parser',
    'Inspect a registry path, tag and optional digest',
    'Code',
    'devops'
  ],
  [
    'retry-schedule',
    'Exponential backoff',
    'Calculate capped delays and total retry time',
    'Code',
    'devops'
  ],
  ['glob', 'Glob matcher', 'Match paths using *, ** and ? wildcards', 'Code', 'devops'],
  ['path-tree', 'Directory tree', 'Render a file tree from relative paths', 'Code', 'devops'],
  [
    'cron-human',
    'Cron explainer',
    'Describe a five-field cron schedule in everyday language',
    'Time',
    'planning'
  ],
  ['cron-build', 'Cron builder', 'Schedule recurring jobs by time and weekday', 'Time', 'planning'],
  [
    'age',
    'Age calculator',
    'Find complete years, months and days between two dates',
    'Time',
    'planning'
  ],
  [
    'week-date',
    'ISO week to date',
    'Resolve a year, ISO week and weekday to a calendar date',
    'Time',
    'planning'
  ],
  [
    'date-quarter',
    'Quarter boundaries',
    'Find fiscal quarter dates from a starting month',
    'Time',
    'planning'
  ],
  [
    'date-calendar',
    'Calendar facts',
    'See weekday, month boundaries and days left in the year',
    'Time',
    'planning'
  ],
  [
    'date-split',
    'Split a date range',
    'Divide an inclusive date range into fixed-size batches',
    'Time',
    'planning'
  ],
  [
    'month-shift',
    'Add calendar months',
    'Move by whole months and clamp to the last valid day',
    'Time',
    'planning'
  ],
  [
    'date-random',
    'Random dates',
    'Sample calendar dates from an inclusive range',
    'Time',
    'planning'
  ],
  [
    'date-weekdays',
    'Weekday counts',
    'Count occurrences of each weekday in a range',
    'Time',
    'planning'
  ],
  [
    'epoch-precision',
    'Precise Unix time',
    'Convert seconds, milliseconds, microseconds and nanoseconds without rounding',
    'Time',
    'planning'
  ],
  ['time-12', '12 ↔ 24 hour clock', 'Convert clock times with AM and PM', 'Time', 'planning'],
  [
    'day-progress',
    'Day progress',
    'Calculate elapsed and remaining time at a given clock reading',
    'Time',
    'planning'
  ],
  [
    'timecode',
    'Frame timecode',
    'Convert non-drop timecodes and frame numbers',
    'Time',
    'planning'
  ],
  [
    'epoch-snowflake',
    'Discord Snowflake viewer',
    'Inspect creation time and sequence fields',
    'Time',
    'planning'
  ],
  [
    'time-bucket',
    'Time buckets',
    'Group UTC timestamps into intervals and count events',
    'Time',
    'planning'
  ],
  ['calendar-ics', 'Calendar invite', 'Create a UTC event in iCalendar format', 'Time', 'planning'],
  ['time-offset', 'Fixed UTC offset', 'Show local wall time at a fixed offset', 'Time', 'planning'],
  [
    'ip-kind',
    'IP address classification',
    'Identify address family, scope and normalized form',
    'Web',
    'addresses',
    'ipv4 ipv6 network'
  ],
  [
    'ip-binary',
    'IP binary view',
    'Read grouped bits and hexadecimal octets',
    'Web',
    'addresses',
    'ipv4 ipv6 network'
  ],
  [
    'ip-number',
    'IPv6 integer',
    'Convert an IPv6 address to a decimal integer and back',
    'Web',
    'addresses',
    'ipv4 ipv6 network'
  ],
  [
    'ip-map',
    'IPv4-mapped IPv6',
    'Map an IPv4 literal to IPv6 or unwrap it',
    'Web',
    'addresses',
    'ipv4 ipv6 network'
  ],
  [
    'ip-reverse',
    'Reverse DNS name',
    'Format the reverse zone name for a PTR record',
    'Web',
    'addresses',
    'ipv4 ipv6 network'
  ],
  [
    'ip-mask',
    'Prefix and netmask',
    'Translate a prefix length to a contiguous mask or back',
    'Web',
    'addresses',
    'ipv4 ipv6 network'
  ],
  [
    'ipv6-block',
    'IPv6 network calculator',
    'Compute IPv6 block boundaries and exact capacity',
    'Web',
    'addresses',
    'ipv4 ipv6 network'
  ],
  [
    'cidr-contains',
    'CIDR membership',
    'Check whether an address falls inside a network',
    'Web',
    'addresses',
    'ipv4 ipv6 network'
  ],
  [
    'cidr-overlap',
    'Subnet overlap',
    'Compare two CIDR blocks for intersection and containment',
    'Web',
    'addresses',
    'ipv4 ipv6 network'
  ],
  [
    'cidr-split',
    'Divide a subnet',
    'Divide a CIDR block into equal subnets',
    'Web',
    'addresses',
    'ipv4 ipv6 network'
  ],
  [
    'ip-common',
    'Common network prefix',
    'Find the smallest single block covering a pair of addresses',
    'Web',
    'addresses',
    'ipv4 ipv6 network'
  ],
  [
    'ip-distance',
    'IP address distance',
    'Count the inclusive span of two IP addresses',
    'Web',
    'addresses',
    'ipv4 ipv6 network'
  ],
  [
    'mac-format',
    'MAC address formatter',
    'Convert hardware address separators and case',
    'Web',
    'addresses',
    'ipv4 ipv6 network'
  ],
  [
    'mac-flags',
    'MAC bit inspector',
    'Read unicast and administration flags',
    'Web',
    'addresses',
    'ipv4 ipv6 network'
  ],
  [
    'mac-eui',
    'Modified EUI-64',
    'Derive an IPv6 interface ID from a 48-bit MAC',
    'Web',
    'addresses',
    'ipv4 ipv6 network'
  ],
  [
    'password',
    'Password generator',
    'Generate random passwords from a chosen character set',
    'Create',
    'fixtures'
  ],
  [
    'custom-id',
    'Custom alphabet IDs',
    'Sample characters uniformly from your own alphabet',
    'Create',
    'fixtures'
  ],
  [
    'uuid5',
    'UUID v5',
    'Create deterministic identifiers from names and namespaces',
    'Create',
    'fixtures'
  ],
  [
    'uuid-time',
    'Time from UUID',
    'Read the embedded date in a v1, v6 or v7 identifier',
    'Create',
    'fixtures'
  ],
  [
    'ulid-time',
    'ULID inspector',
    'Decode a ULID creation time and random portion',
    'Create',
    'fixtures'
  ],
  [
    'objectid',
    'ObjectId generator',
    'Make sample MongoDB ObjectIds with a timestamp',
    'Create',
    'fixtures'
  ],
  [
    'objectid-date',
    'ObjectId inspector',
    'Read time, process bytes and counter from an ObjectId',
    'Create',
    'fixtures'
  ],
  [
    'traceparent',
    'Trace context generator',
    'Make sample W3C traceparent header values',
    'Create',
    'fixtures'
  ],
  [
    'hmac',
    'HMAC generator',
    'Calculate a keyed digest for webhook test data',
    'Create',
    'fixtures'
  ],
  [
    'random-bytes',
    'Random bytes',
    'Create exact-length random byte sequences',
    'Create',
    'fixtures'
  ],
  ['vcard', 'vCard contact', 'Build a vCard from sample contact details', 'Create', 'fixtures'],
  [
    'email-plus',
    'Plus addressing',
    'Create tagged email aliases for test cases',
    'Create',
    'fixtures'
  ],
  ['luhn', 'Luhn check digit', 'Compute or verify a decimal check digit', 'Create', 'fixtures'],
  ['gtin', 'GTIN check digit', 'Calculate EAN, UPC and GTIN check digits', 'Create', 'fixtures'],
  [
    'sample-logs',
    'Log fixture generator',
    'Create JSON Lines or plain application logs',
    'Create',
    'fixtures'
  ],
  [
    'sample-sql',
    'SQL seed rows',
    'Generate sample INSERT statements for a test table',
    'Create',
    'fixtures'
  ],
  [
    'sample-events',
    'Calendar fixture data',
    'Generate timestamped events as JSON from a UTC start',
    'Create',
    'fixtures'
  ],
  [
    'sample-matrix',
    'Random matrix',
    'Create a rectangular numeric dataset for tests',
    'Create',
    'fixtures'
  ],
  [
    'sample-coordinates',
    'Sample coordinates',
    'Generate synthetic latitude and longitude pairs',
    'Create',
    'fixtures'
  ],
  [
    'sample-urls',
    'URL fixture generator',
    'Make example.org URLs with query parameters and paths',
    'Create',
    'fixtures'
  ],
  [
    'z-scores',
    'Z-scores',
    'Standardize a dataset by its population deviation',
    'Numbers',
    'metrics'
  ],
  ['quartile', 'Outlier detector', 'Flag values outside the 1.5 IQR fences', 'Numbers', 'metrics'],
  [
    'histogram',
    'Numeric histogram',
    'Distribute a sample across equal-width buckets',
    'Numbers',
    'metrics'
  ],
  [
    'geometric',
    'Geometric mean',
    'Find compound growth factors across positive values',
    'Numbers',
    'metrics'
  ],
  ['harmonic', 'Harmonic mean', 'Average rates for equal-sized tasks', 'Numbers', 'metrics'],
  ['rms', 'Root mean square', 'Calculate RMS amplitude and peak level', 'Numbers', 'metrics'],
  [
    'ema',
    'Exponential moving average',
    'Smooth a series with a configurable weight',
    'Numbers',
    'metrics'
  ],
  [
    'series-change',
    'Sequential changes',
    'Find changes and percentage changes between samples',
    'Numbers',
    'metrics'
  ],
  [
    'normalize-range',
    'Min-max normalization',
    'Map a sample to the unit interval',
    'Numbers',
    'metrics'
  ],
  [
    'correlation',
    'Pearson correlation',
    'Measure the linear relationship of two series',
    'Numbers',
    'metrics'
  ],
  ['cosine', 'Cosine similarity', 'Compare the directions of two vectors', 'Numbers', 'metrics'],
  [
    'vector-distance',
    'Vector distances',
    'Measure Euclidean, Manhattan and maximum distances',
    'Numbers',
    'metrics'
  ],
  [
    'prediction-error',
    'Prediction error',
    'Calculate MAE, MSE and RMSE for predictions',
    'Numbers',
    'metrics'
  ],
  [
    'confusion',
    'Classification metrics',
    'Compute accuracy, recall, precision and F1',
    'Numbers',
    'metrics'
  ],
  [
    'entropy',
    'Shannon entropy',
    'Measure entropy in bits from observed counts',
    'Numbers',
    'metrics'
  ],
  [
    'dot-product',
    'Dot product',
    'Multiply paired coordinates and sum the results',
    'Numbers',
    'metrics'
  ],
  [
    'cross-product',
    'Cross product',
    'Compute a perpendicular vector in three dimensions',
    'Numbers',
    'metrics'
  ],
  [
    'polygon-area',
    'Polygon area',
    'Use the shoelace formula on ordered XY vertices',
    'Numbers',
    'metrics'
  ],
  [
    'coordinate',
    'Polar coordinates',
    'Convert between Cartesian and polar points',
    'Numbers',
    'metrics'
  ],
  [
    'triangle',
    'Triangle measurements',
    'Find area, perimeter and angles from three sides',
    'Numbers',
    'metrics'
  ],
  [
    'complex',
    'Complex arithmetic',
    'Combine two complex numbers using real and imaginary parts',
    'Numbers',
    'metrics'
  ],
  [
    'sequence',
    'Sequence generator',
    'Generate arithmetic or geometric sequences',
    'Numbers',
    'metrics'
  ],
  [
    'byte-align',
    'Memory alignment',
    'Round byte counts to a block boundary and calculate padding',
    'Numbers',
    'metrics'
  ],
  [
    'audio-size',
    'PCM size',
    'Estimate uncompressed audio size from sample settings',
    'Numbers',
    'metrics'
  ],
  [
    'video-size-estimate',
    'Video size estimate',
    'Estimate size from running time and combined bitrate',
    'Numbers',
    'metrics'
  ],
  [
    'little-law',
    'Concurrency estimate',
    'Apply Little’s law to steady-state request traffic',
    'Numbers',
    'metrics'
  ],
  [
    'bundle-budget',
    'Bundle budget',
    'Compare asset sizes to a total byte limit',
    'Numbers',
    'metrics'
  ],
  [
    'cache-size',
    'Cache address bits',
    'Divide a physical address into tag, index and offset',
    'Numbers',
    'metrics'
  ],
  [
    'partition',
    'Page table sizing',
    'Compute page counts and single-level table memory',
    'Numbers',
    'metrics'
  ],
  [
    'resistor-parallel',
    'Equivalent resistance',
    'Compare parallel and series resistor networks',
    'Numbers',
    'metrics'
  ],
  [
    'voltage-divider',
    'Voltage divider',
    'Calculate ideal unloaded output voltage',
    'Numbers',
    'metrics'
  ],
  [
    'rc-time',
    'RC time constant',
    'Calculate a time constant and a first-order cutoff',
    'Numbers',
    'metrics'
  ],
  [
    'text-occurrences',
    'Count occurrences',
    'Find literal matches including overlapping occurrences',
    'Text',
    'editing'
  ],
  [
    'text-consecutive',
    'Collapse consecutive lines',
    'Remove only adjacent duplicates',
    'Text',
    'editing'
  ],
  [
    'text-unique-words',
    'Unique word list',
    'Keep each word on its first appearance',
    'Text',
    'editing'
  ],
  [
    'text-word-lengths',
    'Word length distribution',
    'Count words by Unicode character length',
    'Text',
    'editing'
  ],
  [
    'text-bigrams',
    'Character n-grams',
    'Count overlapping sequences of code points',
    'Text',
    'editing'
  ],
  [
    'word-overlap',
    'Word set similarity',
    'Compute Jaccard similarity and list shared tokens',
    'Text',
    'editing'
  ],
  [
    'text-reverse-words',
    'Reverse word order',
    'Reverse the words within each line',
    'Text',
    'editing'
  ],
  [
    'text-alternating',
    'Alternating case',
    'Switch letter case after every letter',
    'Text',
    'editing'
  ],
  ['text-swapcase', 'Swap case', 'Invert lower and upper case in a string', 'Text', 'editing'],
  [
    'text-quotes',
    'Quote normalizer',
    'Replace typographic quotes and dashes with ASCII',
    'Text',
    'editing'
  ],
  [
    'text-marks',
    'Show whitespace',
    'Reveal tabs, spaces, line breaks and nonbreaking spaces',
    'Text',
    'editing'
  ],
  [
    'text-untag',
    'Hashtag and mention finder',
    'Extract #tags and @handles from text',
    'Text',
    'editing'
  ],
  [
    'text-acronyms',
    'Acronym finder',
    'Collect uppercase tokens with two or more letters',
    'Text',
    'editing'
  ],
  ['text-delimit', 'Join lines', 'Join nonempty lines with a custom separator', 'Text', 'editing'],
  [
    'text-columns',
    'Whitespace column picker',
    'Read field positions from space-separated records',
    'Text',
    'editing'
  ],
  [
    'text-insert',
    'Insert every N lines',
    'Insert a separator after groups of lines',
    'Text',
    'editing'
  ],
  [
    'text-interleave',
    'Interleave lines',
    'Alternate rows from two blocks without dropping extras',
    'Text',
    'editing'
  ],
  [
    'text-regex-replace',
    'Regex replace',
    'Replace JavaScript pattern matches with capture references',
    'Text',
    'editing'
  ],
  [
    'text-regex-split',
    'Regex split',
    'Separate values at JavaScript regex matches',
    'Text',
    'editing'
  ],
  [
    'text-mask-regex',
    'Pattern redaction',
    'Mask matching text before copying a sample',
    'Text',
    'editing'
  ],
  [
    'md-fences',
    'Markdown code extractor',
    'Pull out fenced snippets in document order',
    'Text',
    'editing'
  ],
  [
    'md-frontmatter',
    'Front matter splitter',
    'Extract YAML front matter or the remaining Markdown',
    'Text',
    'editing'
  ],
  [
    'text-lines-json',
    'Line pairs to object',
    'Build a JSON object from key-value lines',
    'Text',
    'editing'
  ],
  [
    'text-list-md',
    'Markdown list builder',
    'Format one item per line as a list',
    'Text',
    'editing'
  ],
  [
    'text-mirror',
    'Mirror text',
    'Flip each line by grapheme while swapping brackets',
    'Text',
    'editing'
  ],
  [
    'text-charmap',
    'Character map',
    'Translate literal characters using two equal-length alphabets',
    'Text',
    'editing'
  ],
  [
    'text-slice',
    'Substring by character',
    'Slice by Unicode code point with signed positions',
    'Text',
    'editing'
  ],
  [
    'text-permute',
    'Word permutations',
    'List distinct reorderings of up to seven words',
    'Text',
    'editing'
  ],
  [
    'text-trim-indent',
    'Dedent a block',
    'Remove common leading indentation without flattening nested lines',
    'Text',
    'editing'
  ],
  [
    'text-jsonl',
    'Filter JSON Lines',
    'Keep matching field values in newline-delimited records',
    'Text',
    'editing'
  ],
  ['electric-field', 'Electric field', 'Convert V/m, kV/m, V/cm, mV/mm, N/C', 'Units', 'units'],
  ['resistivity', 'Electrical resistivity', 'Convert Ω·m, Ω·cm, µΩ·cm, Ω·mm²/m', 'Units', 'units'],
  ['conductivity', 'Electrical conductivity', 'Convert S/m, S/cm, mS/cm, µS/cm', 'Units', 'units'],
  ['current-density', 'Current density', 'Convert A/m², A/cm², A/mm², mA/cm²', 'Units', 'units'],
  [
    'surface-charge',
    'Surface charge density',
    'Convert C/m², mC/m², µC/m², µC/cm²',
    'Units',
    'units'
  ],
  ['magnetic-field', 'Magnetic field strength', 'Convert A/m, kA/m, A/cm, mA/m', 'Units', 'units'],
  [
    'thermal-conductivity',
    'Thermal conductivity',
    'Convert W/(m·K), mW/(m·K), W/(cm·K)',
    'Units',
    'units'
  ],
  ['heat-flux', 'Heat flux', 'Convert W/m², kW/m², W/cm², mW/cm²', 'Units', 'units'],
  ['thermal-resistance', 'Thermal resistance', 'Convert K/W, K/kW, °C/W, °F/W', 'Units', 'units'],
  [
    'specific-energy',
    'Specific energy',
    'Convert J/kg, kJ/kg, J/g, Wh/kg, kWh/kg',
    'Units',
    'units'
  ],
  [
    'power-density',
    'Volumetric power density',
    'Convert W/m³, kW/m³, W/L, W/cm³',
    'Units',
    'units'
  ],
  ['mass-area', 'Areal density', 'Convert g/m², kg/m², g/cm², mg/cm²', 'Units', 'units'],
  ['linear-density', 'Linear mass density', 'Convert kg/m, g/m, g/km, kg/km', 'Units', 'units'],
  ['specific-volume', 'Specific volume', 'Convert m³/kg, L/kg, mL/g, cm³/kg', 'Units', 'units'],
  ['moment-inertia', 'Moment of inertia', 'Convert kg·m², kg·cm², g·cm², g·mm²', 'Units', 'units'],
  ['surface-tension', 'Surface tension', 'Convert N/m, mN/m, dyn/cm, N/cm', 'Units', 'units'],
  [
    'angular-acceleration',
    'Angular acceleration',
    'Convert rad/s², deg/s², rev/s², rpm/s',
    'Units',
    'units'
  ],
  [
    'jerk',
    'Rate of acceleration change',
    'Convert m/s³, mm/s³, cm/s³, ft/s³',
    'Units',
    'units',
    'jerk'
  ],
  [
    'wavenumber',
    'Spatial frequency',
    'Convert cycles/m, cycles/mm, cycles/cm, cycles/in',
    'Units',
    'units'
  ],
  [
    'luminance-units',
    'Display luminance',
    'Convert cd/m², nit, kcd/m², cd/cm², foot-lambert',
    'Units',
    'units'
  ],
  ['solid-angle', 'Solid angle', 'Convert sr, msr, deg², spat', 'Units', 'units'],
  [
    'signal-delay',
    'Signal propagation distance',
    'Convert light-second, light-millisecond, light-microsecond, light-nanosecond, m, km',
    'Units',
    'units',
    'light vacuum speed'
  ],
  ['pixel-count', 'Image resolution units', 'Convert px, kpx, MP, GP', 'Units', 'units'],
  ['throughput', 'Request throughput', 'Convert req/s, req/min, req/h, req/day', 'Units', 'units'],
  [
    'compute-rate',
    'Floating-point throughput',
    'Convert FLOP/s, kFLOP/s, MFLOP/s, GFLOP/s, TFLOP/s, PFLOP/s',
    'Units',
    'units'
  ]
] as const
