// Prerender the locked, self-contained Scalar distribution alongside the reference.
export const dynamic = 'force-static'
export async function GET() {
  const bundle = Bun.file('../node_modules/@scalar/api-reference/dist/browser/standalone.js')
  return new Response(await bundle.arrayBuffer(), {
    headers: { 'Content-Type': 'text/javascript; charset=utf-8' }
  })
}
