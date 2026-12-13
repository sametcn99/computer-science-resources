import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { z } from 'zod'
import type { summary } from '../common'

type Step = { name: string; command: string; ms: number; status: string }
type Edge = { input: string; expected: string; observed: string; ok: boolean; ms: number }
type Time = ReturnType<typeof summary>
type Case = {
  time: Time | null
  long?: Time
  bytes?: Time | number
  requests?: Time
  perSecond?: number
}
type Run = {
  started: string
  mode: string
  revision: string
  dirty: boolean
  bun: string
  cpu: string
  cores: number
  platform: string
  arch: string
  workers: number
  steps: Step[]
}
const review = z.object({
  summary: z.string().min(1),
  findings: z.array(
    z.object({
      priority: z.enum(['P1', 'P2', 'P3']),
      title: z.string(),
      evidence: z.string(),
      action: z.string(),
      verify: z.string()
    })
  )
})
const h = (value: unknown) => Bun.escapeHTML(String(value ?? '—'))
const num = (n?: number) => (n == null ? '—' : Number(n.toFixed(3)))
function table(headers: string[], rows: unknown[][]) {
  return (
    '<div class="scroll"><table><thead><tr>' +
    headers.map((s) => '<th>' + h(s) + '</th>').join('') +
    '</tr></thead><tbody>' +
    rows
      .map((row) => '<tr>' + row.map((x) => '<td>' + h(x) + '</td>').join('') + '</tr>')
      .join('') +
    '</tbody></table></div>'
  )
}
function panel(title: string, content: string, open = false) {
  return (
    '<details' +
    (open ? ' open' : '') +
    '><summary>' +
    h(title) +
    '</summary>' +
    content +
    '</details>'
  )
}
export function report(dir: string) {
  const file = (name: string) => dir + '/' + name
  const read = (name: string) => readFileSync(file(name), 'utf8')
  const json = (name: string) =>
    existsSync(file(name + '.json')) ? JSON.parse(read(name + '.json')) : undefined
  const run: Run = json('run')
  const notes = review.optional().parse(json('review'))
  const failed = run.steps.filter((s) => s.status !== 'ok')
  const edges: Edge[] = json('edges') ?? []
  const mismatches = edges.filter((r) => !r.ok)
  const info = json('services') ?? json('payloads') ?? json('agents')
  const mixed = json('mixed')
  const publisher = json('agents')?.publisher
  const gaps: string[] = []
  const panels: string[] = []
  const tips: string[] = []
  const metrics = ['Senaryo', 'n', 'p50 ms', 'p95 ms', 'Maks. ms']
  function times(name: string, time: Time) {
    return [name, time.n, num(time.p50), num(time.p95), num(time.max)]
  }
  if (failed.length)
    tips.push(
      'Önce eksik adımları incele (' +
        failed.map((s) => s.name).join(', ') +
        '). İlgili .log dosyasından nedeni doğrula ve aynı koşullarda tekrarla.'
    )
  if (mismatches.length)
    tips.push(
      'Beklentiden sapan ' +
        mismatches.length +
        ' sınır durumunu tek tek tekrarla. API sözleşmesini ve yanıtı karşılaştır. Doğrulanan örnekleri regresyon testine ekle.'
    )
  for (const name of [
    'journey-mobile',
    'journey-desktop',
    'services',
    'mixed',
    'agents',
    'native',
    'local'
  ]) {
    const data = json(name)
    if (!data) continue
    const rows = Object.entries<Case>(data.results).sort(
      (a, b) => (b[1].time?.p50 ?? 0) - (a[1].time?.p50 ?? 0)
    )
    const timed = rows.flatMap(([key, r]) => {
      if (!r.time) {
        gaps.push(name + ' / ' + key)
        return []
      }
      return [
        [
          ...times(key, r.time),
          num(typeof r.bytes === 'number' ? r.bytes : r.bytes?.p50),
          num(r.requests?.p50),
          num(r.long?.p50),
          num(r.perSecond)
        ]
      ]
    })
    panels.push(
      panel(
        name + ' · ' + timed.length,
        table([...metrics, 'Bayt', 'Fetch', 'Uzun görev ms', 'İşlem/sn'], timed)
      )
    )
    const first = rows[0]
    if (!first?.[1].time) continue
    const [key, r] = first
    const evidence =
      name + ' / ' + key + ' (p50 ' + num(r.time!.p50) + ' ms, n=' + r.time!.n + '). '
    if (name.startsWith('journey'))
      tips.push(
        evidence +
          'Bu profilde medyanı en yüksek adım. ' +
          (r.long?.p50
            ? 'Uzun görevlerin medyanı ' +
              num(r.long.p50) +
              ' ms. Tarayıcı izinde ana iş parçacığını incele.'
            : 'İstek sırasını ve görünümün hazır olma anını tarayıcı izinde karşılaştır.') +
          ' Aynı profilde adım süresini yeniden ölç.'
      )
    if (name === 'mixed')
      tips.push(
        evidence +
          'Karma yükte medyanı en yüksek rota. Tek istemcili kontrolle karşılaştır, sunucu zamanlamasını ve kuyruk beklemesini ayrı ölç.'
      )
  }
  for (const name of ['load-mobile', 'load-desktop']) {
    const data = json(name)
    if (data)
      panels.push(
        panel(
          name,
          table(
            ['Metrik', 'n', 'p50', 'p95'],
            Object.entries<{ samples: number[]; median: number; p95: number }>(data.metrics).map(
              ([key, v]) => [key, v.samples.length, num(v.median), num(v.p95)]
            )
          )
        )
      )
  }
  const details = json('details')
  if (details) {
    const labels: Record<string, string> = {
      first: 'İlk detay',
      later: 'Sonraki farklı detaylar',
      repeat: 'Aynı detayın tekrarı'
    }
    panels.push(
      panel(
        'Detay sayfaları · ' + details.runs + ' yeni sunucu başlangıcı',
        table(
          metrics,
          details.results.map(({ name, time }: { name: string; time: Time }) => {
            const [phase, cache] = name.split('.')
            return times(labels[phase] + ' · ' + cache, time)
          })
        )
      )
    )
  }
  const payloads = json('payloads')?.candidates
  if (payloads) {
    for (const key of ['catalog', 'rss']) {
      const delta = payloads[key + 'Digest'].gzip - payloads[key].gzip
      if (delta > 0)
        tips.push(
          key +
            ' için özet anahtar denemesi gzip boyutunu ' +
            delta +
            ' bayt artırdı. Mevcut biçimi koru ve alternatifleri sıkıştırılmış boyutla karşılaştır.'
        )
    }
    panels.push(
      panel(
        'Veri boyutları · Digest ve Window96 simülasyondur',
        table(
          ['Biçim', 'JSON B', 'gzip B'],
          Object.entries<{ bytes: number; gzip: number }>(payloads).map(([key, v]) => [
            key,
            v.bytes,
            v.gzip
          ])
        )
      )
    )
  }
  if (run.steps.some((s) => s.name === 'ranking' && s.status === 'ok')) {
    const rank = JSON.parse(read('ranking.log'))
    panels.push(
      panel(
        'Sıralama · deneysel sorgu',
        table(
          metrics,
          rank.results.flatMap((r: { page: number; baseline: Time; candidate: Time }) => [
            times(r.page + ' / mevcut', r.baseline),
            times(r.page + ' / aday', r.candidate)
          ])
        )
      )
    )
  }
  for (const name of ['catalog', 'runtime', 'connections', 'metrics']) {
    if (existsSync(file(name + '.log')))
      panels.push(panel(name, '<pre>' + h(read(name + '.log')) + '</pre>'))
  }
  if (existsSync(file('screens.log'))) {
    const screens = [...read('screens.log').matchAll(/^(\d+) (\w+) (\{.*\})$/gm)].map(
      ([, width, name, data]) => {
        const { overflow, tools } = JSON.parse(data)
        if (overflow > 0)
          tips.push(
            name +
              ' · ' +
              width +
              ' px genişlikte ' +
              overflow +
              ' px yatay taşma var. Ekran görüntüsünü incele ve aynı genişlikte taşmayı yeniden ölç.'
          )
        return [name, width, overflow, tools?.length]
      }
    )
    if (screens.length)
      panels.push(
        panel('Ekran kontrolleri', table(['Sayfa', 'Genişlik px', 'Taşma px', 'WebMCP'], screens))
      )
  }
  if (gaps.length)
    tips.push(
      'Örnek alınamadı (' +
        gaps.join(', ') +
        '). Bu senaryoları içeren bir test yayınıyla tekrarla.'
    )
  const overview = notes
    ? '<p>' +
      h(notes.summary) +
      '</p>' +
      notes.findings
        .map(
          (f) =>
            '<article><h3><b>' +
            h(f.priority) +
            '</b> ' +
            h(f.title) +
            '</h3><p>' +
            h(f.evidence) +
            '</p><p>' +
            h(f.action) +
            '</p><small>' +
            h(f.verify) +
            '</small></article>'
        )
        .join('')
    : ''
  const stats = [
    ['Adım', run.steps.length - failed.length + ' / ' + run.steps.length],
    ['Sınır testi', edges.length ? edges.length - mismatches.length + ' / ' + edges.length : '—'],
    ['RSS makalesi', info?.rss.count],
    ['Katalog', info?.catalog.resources]
  ]
  const html = `<!doctype html><html lang="tr"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'">
<title>CSBuddy · Performans raporu</title>
<style>
:root{color-scheme:dark;background:#0b1018;color:#e4ebf5;font:16px/1.55 system-ui,sans-serif}
body{max-width:1080px;margin:auto;padding:4vw}h1{line-height:1.12;font-size:clamp(29px,5vw,50px);letter-spacing:-.04em;margin:.35em 0}
h2{font-size:22px;margin-top:2em}h3{margin:0}p,small,li{color:#c3cfe0}small{font-size:14px}
b,summary{color:#78e3cb}strong{color:#ffc87a}li+li{margin-top:.8em}
section{display:grid;grid-template-columns:repeat(auto-fit,minmax(135px,1fr));gap:12px;margin:24px 0}
article,details,section div{padding:16px;border:1px solid #2c394d;border-radius:12px;background:#121b29;margin-bottom:10px;overflow-wrap:anywhere}
section b{display:block;font-size:25px;font-variant-numeric:tabular-nums}
summary{cursor:pointer;font-weight:600}summary:hover{color:#c7fff1}
.scroll,pre{overflow:auto;margin-top:14px;background:#0b1420;color:#d4e2f2}pre{padding:12px}
table{width:100%;border-collapse:collapse;font-size:14px;font-variant-numeric:tabular-nums}
th,td{padding:9px;text-align:right;border-bottom:1px solid #29394c;white-space:nowrap}
th{color:#acc3e3;background:#19263a}td:first-child,th:first-child{text-align:left;white-space:normal;min-width:155px;overflow-wrap:anywhere}
tr:hover{background:#1d2b40}main{overflow-wrap:anywhere}
</style><main>
<b>CSBUDDY · ${h(run.mode.toUpperCase())} · ${h(run.started)}</b><h1>Sistem performansı</h1>
<small>${h(run.revision.slice(0, 12))}${run.dirty ? ' + yerel değişiklikler' : ''} · Bun ${h(run.bun)} · ${h(run.platform)} ${h(run.arch)} · ${h(run.cpu)} × ${h(run.cores)} · Chromium ${h(json('journey-mobile')?.chromium ?? json('native')?.chromium)}</small>
<section>${stats.map(([k, v]) => '<div>' + h(k) + '<b>' + h(v) + '</b></div>').join('')}</section>
${run.mode === 'smoke' ? '<strong>Kısa doğrulama koşusu. Sonuçları kapasite veya regresyon kararı için kullanma.</strong>' : ''}
<p>Yerel üretim derlemesi, sentetik RSS ve sıralı testler. Mobil profilde 4× CPU yavaşlatma, yalnızca mobil gezinmede 80 ms ek gecikme var. 20’den az örnekte p95 en yüksek değere eşittir. Ekran görüntüleri ve ham veriler rapor klasöründedir.</p>
<p>Canlı yayıncılar, dış ağ teslimatı ve üretim altyapısı kapsam dışında. Telegram ve Discord için mesaj hazırlama, Private için yerel Vault sunucusuna şifreli kayıt yazma ve geri okuma ölçülür. Worker kapalı olduğundan sağlık kontrolünde 503 beklenebilir.</p>
${overview ? '<h2>Öncelikli öneriler</h2>' + overview : ''}
<h2>Otomatik inceleme önerileri</h2><ul>${tips.map((t) => '<li>' + h(t) + '</li>').join('')}</ul>
<h2>Sınır durumları</h2>
${
  edges.length
    ? panel(
        'Beklenen ve gözlenen sonuçlar · ' + mismatches.length + ' sapma',
        table(
          ['Girdi', 'Beklenen', 'Gözlenen', 'Toplam ms', 'Sonuç'],
          edges
            .toSorted((a, b) => Number(a.ok) - Number(b.ok))
            .map((e) => [e.input, e.expected, e.observed, num(e.ms), e.ok ? 'Geçti' : 'Sapma'])
        ),
        !!mismatches.length
      )
    : 'Ölçüm alınamadı.'
}
<p>Her satır tek kontrol akışının toplam süresini içerir. Çoklu sayfalarda ve eşzamanlı isteklerde bu süre tek istek gecikmesini göstermez.</p>
<h2>Ölçümler</h2><p>Karma yük süresi ${h(mixed?.seconds)} sn · İstemci ${h(mixed?.concurrency)} · Hata sayısı ${h(mixed ? Object.values<number>(mixed.errors).reduce((s, n) => s + n, 0) : undefined)} · Örneksiz senaryo ${gaps.length} · RSS ajan testi ${h(publisher)}</p>
${panels.join('')}
<h2>Çalıştırma kaydı</h2><p>Adım süreleri kurulum ve test maliyetlerini de içerir. Başarısız veya atlanan adımları ilgili günlüklerle birlikte değerlendir.</p>
${panel(
  'Komutlar · ' + failed.length + ' eksik adım',
  table(
    ['Adım', 'Durum', 'Süre ms', 'Komut'],
    run.steps.map((s) => [s.name, s.status, s.ms, s.command])
  ),
  !!failed.length
)}
</main></html>`
  writeFileSync(file('report.html'), html)
  console.log(file('report.html'))
}
if (import.meta.main) {
  if (Bun.argv.length !== 3) throw Error('Pass one system run directory')
  report(resolve(Bun.argv[2]))
}
