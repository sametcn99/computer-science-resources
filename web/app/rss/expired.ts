import { deadline } from '../../../shared/rss/links'
export function expired(id: string) {
  const expiry = deadline(id)
  if (!expiry || expiry > Date.now()) return
  return new Response(
    `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Article expired | CSBuddy</title>
 <main style="font:1rem/1.6 system-ui;max-width:34rem;margin:12vh auto;padding:1.5rem"><strong>CSBuddy / RSS</strong><h1>This article has expired.</h1><p>CSBuddy keeps articles for 30 days. You can still open the original article using the title in the Telegram message.</p><a href="/rss">Browse latest articles</a> · <a href="/">Go to homepage</a></main></html>`,
    {
      status: 410,
      headers: {
        'Content-Type': 'text/html; charset=utf-8',
        'Cache-Control': 'no-store',
        'X-Robots-Tag': 'noindex'
      }
    }
  )
}
