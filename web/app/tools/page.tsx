import { notFound } from 'next/navigation'
import { enabled } from '../discovery/features'
import Directory from './directory'
export const metadata = {
  title: 'Developer toolbox | CSBuddy',
  description:
    'Search and pin browser-local tools for code, data, encodings, design, text, time and unit conversions.',
  robots: { index: false, follow: false }
}
export default function Page() {
  if (!enabled('tools')) notFound()
  return <Directory />
}
