import { notFound } from 'next/navigation'
import { enabled } from '../discovery/features'
import Directory from './directory'
export const metadata = {
  title: 'Developer toolbox | CSBuddy',
  description: 'Eleven browser-local utilities for code, dates, text and colors.',
  robots: { index: false, follow: false }
}
export default function Page() {
  if (!enabled('tools')) notFound()
  return <Directory />
}
