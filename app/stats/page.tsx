import { connection } from 'next/server'
import { status } from '../../data/worker-status'
import Monitor from './monitor'
import './stats.css'
export const metadata = { title: 'Worker status | CSBuddy', robots: { index: false } }
export default async function Stats() {
  await connection()
  return <Monitor initial={status()} />
}
