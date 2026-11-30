import type { Match, Player } from './types'

const DIVISIONS = ['I', 'II', 'III']

export const TIERS = ['Bronce', 'Plata', 'Oro', 'Platino', 'Diamante', 'Élite', 'As', 'Unreal'] as const

// Los 22 escalones de Ranked (temporada de noviembre de 2026): de Bronce I (0) a Unreal (21).
// Coinciden uno a uno con las divisiones que regresa la API de Osirion para "ranked-br-combined".
export const RANKS: { name: string; tier: (typeof TIERS)[number] }[] = [
  ...TIERS.slice(0, 7).flatMap((tier) => DIVISIONS.map((d) => ({ name: `${tier} ${d}`, tier }))),
  { name: 'Unreal', tier: 'Unreal' },
]

// Escalera vieja de 18 (Élite y Campeón de un solo escalón) → escalera de 22.
export function fromLegacyRank(index: number): number {
  if (index <= 15) return index
  return index === 16 ? 18 : 21
}

export const UNREAL = RANKS.length - 1
export const MAX_SCORE = UNREAL * 100

export function score(rankIndex: number, pct: number): number {
  return rankIndex >= UNREAL ? MAX_SCORE : rankIndex * 100 + pct
}

export interface Standing {
  rankIndex: number
  pct: number
  score: number
}

export function sortByDate(matches: Match[]): Match[] {
  return [...matches].sort((a, b) => a.playedAt.localeCompare(b.playedAt))
}

export function standingOf(player: Player, matches: Match[]): Standing {
  const own = sortByDate(matches.filter((m) => m.playerId === player.id))
  const last = own[own.length - 1]
  const rankIndex = last ? last.rankIndex : player.startRank
  const pct = last ? last.pct : player.startPct
  return { rankIndex, pct, score: score(rankIndex, pct) }
}

// Cambio de puntuación de cada partida respecto a la anterior del mismo jugador.
export function deltas(players: Player[], matches: Match[]): Map<string, number> {
  const result = new Map<string, number>()
  for (const p of players) {
    let prev = score(p.startRank, p.startPct)
    for (const m of sortByDate(matches.filter((x) => x.playerId === p.id))) {
      const s = score(m.rankIndex, m.pct)
      result.set(m.id, s - prev)
      prev = s
    }
  }
  return result
}

export function formatDistance(points: number): string {
  const ranks = Math.floor(points / 100)
  const pct = points % 100
  const parts: string[] = []
  if (ranks > 0) parts.push(`${ranks} ${ranks === 1 ? 'subrango' : 'subrangos'}`)
  if (pct > 0 || ranks === 0) parts.push(`${pct}%`)
  return parts.join(' y ')
}

// Versión corta para listas: "+12%" o, si cruza de división, "+1 subrango y 40%".
export function formatDelta(delta: number): string {
  if (delta === 0) return '±0%'
  return `${delta > 0 ? '+' : '−'}${formatDistance(Math.abs(delta))}`
}

// Versión en frase: "sube 1 subrango y 40%", "baja 6%", "se queda igual".
export function describeDelta(delta: number): string {
  if (delta === 0) return 'se queda igual'
  return `${delta > 0 ? 'sube' : 'baja'} ${formatDistance(Math.abs(delta))}`
}

export function rankAt(points: number): { rankIndex: number; pct: number } {
  const rankIndex = Math.min(UNREAL, Math.max(0, Math.floor(points / 100)))
  return { rankIndex, pct: rankIndex >= UNREAL ? 0 : points - rankIndex * 100 }
}

export function rankLabel(rankIndex: number, pct: number): string {
  return rankIndex >= UNREAL ? 'Unreal' : `${RANKS[rankIndex].name} al ${pct}%`
}
