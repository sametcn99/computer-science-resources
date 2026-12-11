import openPageScore from '../data/openpagescore.json'
import tranco from '../data/tranco.json'
import { registeredDomain } from './domains'
import { sourceHost } from './source-runs'

const trancoRanks = new Map(Object.entries(tranco.ranks))
const authorityScores = new Map<string, number>(Object.entries(openPageScore.scores))

export function rankingSignals(url: string) {
  const host = sourceHost(url)
  const domain = registeredDomain(host)
  return {
    trancoRank: trancoRanks.get(host) ?? trancoRanks.get(domain),
    openPageScore: authorityScores.get(domain)
  }
}

export function rankResources<T extends { url: string }>(
  rows: T[],
  signalsFor = rankingSignals
): T[] {
  const scale = Math.log(Math.max(2, rows.length))
  return rows
    .map((row, index) => {
      const signals = signalsFor(row.url)
      const popularity = signals.trancoRank ? 1 - Math.log10(signals.trancoRank) / 6 : 0
      const authority = (signals.openPageScore ?? 0) / 100
      // Keep high-priority editorial entries distinct even in large collections.
      const editorial = 1 - Math.log1p(index) / scale
      const score = 70 * editorial + 15 * popularity + 15 * authority
      return { row, index, score }
    })
    .sort((a, b) => b.score - a.score || a.index - b.index)
    .map(({ row }) => row)
}
