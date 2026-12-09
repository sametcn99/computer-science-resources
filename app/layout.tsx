import type { Metadata, Viewport } from 'next'
import localFont from 'next/font/local'
import Script from 'next/script'
import Footer from './footer'
import { agentSearch, origin } from './shared'
import '@radix-ui/colors/slate-dark.css'
import '@radix-ui/colors/mint-dark.css'
import '@radix-ui/colors/green-dark.css'
import '@radix-ui/colors/amber-dark.css'
import '@radix-ui/colors/violet-dark.css'
import './style.css'

const inter = localFont({
  src: '../node_modules/@fontsource-variable/inter/files/inter-latin-wght-normal.woff2',
  weight: '100 900',
  variable: '--inter'
})
export const metadata: Metadata = {
  metadataBase: new URL(origin),
  other: Object.fromEntries(
    Object.entries(agentSearch).map(([key, value]) => ['agent:' + key, value])
  ),
  manifest: '/site.webmanifest',
  icons: { icon: '/logo.svg', apple: '/apple-touch-icon.png' }
}
export const viewport: Viewport = { colorScheme: 'dark', themeColor: '#111113' }
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`dark ${inter.variable}`}>
      <body id="top">
        {children}
        <Footer />
        {process.env.VERCEL_ENV === 'production' && (
          <Script
            strategy="lazyOnload"
            src="https://umami.sametcc.me/script.js"
            data-website-id="850f0e07-9c31-4925-8771-b3c60e4a8074"
          />
        )}
      </body>
    </html>
  )
}
