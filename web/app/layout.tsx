import { catalogOrderId } from './catalog'
import type { Metadata, Viewport } from 'next'
import localFont from 'next/font/local'
import { Notifications } from './notice'
import Footer from './footer'
import { Launcher } from './discovery/launcher'
import { NavigationProvider } from './navigation'
import { WebMcpTools } from './webmcp/register'
import { agentSearch, origin, siteName } from './shared'
import '@radix-ui/colors/slate-dark.css'
import '@radix-ui/colors/mint-dark.css'
import '@radix-ui/colors/green-dark.css'
import '@radix-ui/colors/amber-dark.css'
import '@radix-ui/colors/violet-dark.css'
import '../.tailwind/csbuddy-tailwind.css'

const display = localFont({
  src: '../public/csbuddy-display.ttf',
  weight: '700',
  variable: '--csbuddy-display',
  adjustFontFallback: false
})
const inter = localFont({
  src: '../../node_modules/@fontsource-variable/inter/files/inter-latin-wght-normal.woff2',
  weight: '100 900',
  variable: '--inter'
})
export const metadata: Metadata = {
  metadataBase: new URL(origin),
  applicationName: siteName,
  other: Object.fromEntries(
    Object.entries(agentSearch).map(([key, value]) => ['agent:' + key, value])
  ),
  manifest: '/site.webmanifest',
  icons: { icon: '/logo.svg', apple: '/apple-touch-icon.png?v=3' }
}
import { VisitTracker } from './discovery/device'
import { Analytics } from './analytics'
export const viewport: Viewport = { colorScheme: 'dark', themeColor: '#111113' }
export default function Layout({ children }: { children: React.ReactNode }) {
  const { UMAMI_SCRIPT_URL, UMAMI_WEBSITE_ID } = Bun.env
  const umami =
    UMAMI_SCRIPT_URL === undefined && UMAMI_WEBSITE_ID === undefined
      ? {
          url: 'https://umami.sametcc.me/script.js',
          siteId: '5cd980bf-577e-45b2-ab15-4b414a827469'
        }
      : { url: UMAMI_SCRIPT_URL, siteId: UMAMI_WEBSITE_ID }
  return (
    <html
      lang="en"
      className={`box-border [--header-height:75px] [--side:258px] [--gap:clamp(24px,3vw,52px)] [--line:var(--slate-5)]
        [--soft:var(--slate-11)] [--accent:var(--mint-9)] [background:var(--slate-1)] text-(--slate-12) scheme-dark
        [font:14px/1.5_var(--inter),system-ui,sans-serif] scroll-pt-[90px] [:where(&)_*]:box-border [:where(&)_body]:m-0
        [:where(&)_body]:p-0 [:where(&)_h1]:m-0 [:where(&)_h1]:p-0 [:where(&)_h1]:text-[29px] [:where(&)_h1]:leading-[1.28]
        [:where(&)_h1]:tracking-[-1px] [:where(&)_h1]:font-[660] [:where(&)_h1]:[outline:none] [:where(&)_h2]:m-0
        [:where(&)_h2]:p-0 [:where(&)_h3]:m-0 [:where(&)_h3]:p-0 [:where(&)_ul]:m-0 [:where(&)_ul]:p-0 [:where(&)_p]:m-0
        [:where(&)_p]:p-0 [:where(&)_button]:[font:inherit] [:where(&)_button]:text-inherit [:where(&)_button]:[background:none]
        [:where(&)_button]:[border:0] [:where(&)_button]:p-0 [:where(&)_button]:cursor-pointer
        [:where(&)_button]:[text-decoration:none] [:where(&)_button]:touch-manipulation [:where(&)_button]:flex
        [:where(&)_button]:items-center [:where(&)_button]:justify-center [:where(&)_input]:[font:inherit]
        [:where(&)_input]:text-inherit [:where(&)_input]:[background:none] [:where(&)_input]:[border:0] [:where(&)_input]:p-0
        [:where(&)_a]:[font:inherit] [:where(&)_a]:text-inherit [:where(&)_a]:cursor-pointer [:where(&)_a]:[text-decoration:none]
        [:where(&)_a]:touch-manipulation [:where(&)_a]:flex [:where(&)_a]:items-center [:where(&)_svg]:flex-none
        [:where(&)_svg]:stroke-[1.8] [:where(&)_svg]:size-[18px] [:where(&)_:focus-visible]:[outline:2px_solid_var(--accent)]
        [:where(&)_:focus-visible]:outline-offset-[3px] max-1200:[--side:252px] max-1200:[--gap:24px]
        max-700:[--gap:16px] max-700:scroll-pt-[130px] max-700:[:where(&)_h1]:text-[24px]
        motion-reduce:[transition:none]! motion-reduce:[:where(&)_*]:[transition:none]! dark ${inter.variable} ${display.variable}`}
    >
      <body id="top" data-catalog={catalogOrderId}>
        <Notifications />
        <WebMcpTools />
        <NavigationProvider>
          <VisitTracker />
          <Launcher />
          {children}
          <Footer />
        </NavigationProvider>
        <Analytics url={umami.url} siteId={umami.siteId} />
      </body>
    </html>
  )
}
