import init, { TypstCompilerBuilder } from '@myriaddreamin/typst-ts-web-compiler'
import { pages } from './pages'
import { guard, json, png, asset } from './helpers'
export async function run({ id, text, base }) {
  guard(text.length <= 20000, 'Use up to 20,000 characters.')
  await init({ module_or_path: base + 'typst_ts_web_compiler_bg.wasm' })
  const b = new TypstCompilerBuilder()
  await b.set_access_model(
    {},
    () => 0,
    () => false,
    () => undefined,
    () => undefined
  )
  for (const f of [
    'LibertinusSerif-Regular.otf',
    'LibertinusSerif-Bold.otf',
    'LibertinusSerif-Italic.otf',
    'NewCMMath-Regular.otf',
    'DejaVuSansMono.ttf'
  ])
    await b.add_raw_font(new Uint8Array(await (await fetch(base + f)).arrayBuffer()))
  const compiler = await b.build()
  compiler.add_source(
    '/main.typ',
    id === 'formula'
      ? '#set page(width: auto, height: auto, margin: 15pt)\n#set text(size: 22pt)\n$ ' +
          text +
          ' $'
      : text
  )
  const result = compiler.compile('/main.typ', undefined, 'pdf', 3)
  const diagnostics = result?.diagnostics
  if (id === 'typst-check' || !result?.result)
    return {
      value: diagnostics?.length
        ? json(diagnostics)
        : result?.result
          ? 'No issues reported.'
          : json(result)
    }
  const doc = asset('document.pdf', result.result, 'application/pdf')
  const { count, result: images } = await pages(base, doc.blob, '1', id === 'formula' ? 2 : 1)
  return {
    value:
      count + ' pages · first page preview' + (diagnostics?.length ? '\n' + json(diagnostics) : ''),
    downloads: [doc, asset('preview.png', await png(images[0].c), 'image/png')]
  }
}
