import type { Metadata, Viewport } from 'next'
import localFont from 'next/font/local'
import Footer from './footer'
import { NavigationProvider } from './navigation'
import { WebMcpTools } from './webmcp/register'
import { agentSearch, origin, siteLogoPath, siteName } from './shared'
import '@radix-ui/colors/slate-dark.css'
import '@radix-ui/colors/mint-dark.css'
import '@radix-ui/colors/green-dark.css'
import '@radix-ui/colors/amber-dark.css'
import '@radix-ui/colors/violet-dark.css'
import './style.css'
import './skeleton.css'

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
  icons: { icon: siteLogoPath, apple: '/apple-touch-icon.png?v=2' }
}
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
    <html lang="en" className={`dark ${inter.variable}`}>
      <body id="top">
        <WebMcpTools />
        <NavigationProvider>
          {children}
          <Footer />
        </NavigationProvider>
        {umami.url && umami.siteId && (
          <script defer src={umami.url} data-website-id={umami.siteId} />
        )}
      </body>
    </html>
  )
}
