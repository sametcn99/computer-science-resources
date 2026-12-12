import { $ } from 'bun'
import { writeFileSync, mkdirSync, readFileSync } from 'node:fs'
const dir = '.cache/private'
mkdirSync(dir, { recursive: true })
await $`bun --bun tailwindcss -i web/tailwind.css -o .cache/private/ui.css --minify`
const result = await Bun.build({
  entrypoints: ['connections/ui.tsx'],
  target: 'browser',
  minify: true,
  define: { 'process.env.NODE_ENV': '"production"', 'process.env': '{}' }
})
if (!result.success) throw new AggregateError(result.logs)
const assets = {
  '/': {
    type: 'text/html; charset=utf-8',
    body: '<!doctype html><html lang="en" class="dark"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>CSBuddy Private</title><link rel="stylesheet" href="/style.css"><div id="app"></div><script src="/ui.js" defer></script></html>'
  },
  '/ui.js': { type: 'text/javascript; charset=utf-8', body: await result.outputs[0].text() },
  '/style.css': {
    type: 'text/css',
    body:
      ['slate', 'mint', 'amber']
        .map((c) => readFileSync('node_modules/@radix-ui/colors/' + c + '-dark.css', 'utf8'))
        .join('\n') +
      readFileSync(dir + '/ui.css', 'utf8') +
      `
 *{box-sizing:border-box}body{color-scheme:dark;margin:0;color:var(--slate-12);background:var(--slate-1);font:15px/1.55 system-ui}
 main{max-width:44rem;margin:auto;padding:20px;display:grid;gap:18px}
 h1{font-size:1.6rem;margin:0}fieldset{border:0;padding:0}article,details{background:var(--slate-2);padding:14px;border:1px solid var(--slate-6);border-radius:12px}
 label{display:grid;gap:5px}input,textarea,select,button{border:1px solid var(--slate-6);color:inherit;font:inherit;padding:9px;background:var(--slate-3);border-radius:8px;min-width:0;max-width:100%}
 button{display:inline-flex;align-items:center;justify-content:center;gap:6px;cursor:pointer}
 button:disabled{opacity:.5;cursor:default}button:hover{border-color:var(--mint-9)}
 .primary,button[aria-pressed=true]{background:var(--mint-9);color:black}a,strong{color:var(--mint-11)}
 small{color:var(--slate-11)}[role=alert]{color:var(--amber-11)}
 `
  }
}
writeFileSync(dir + '/assets.ts', 'export const assets=' + JSON.stringify(assets))
await $`bun build connections/main.ts --compile --outfile .cache/private/csbuddy-connections`
