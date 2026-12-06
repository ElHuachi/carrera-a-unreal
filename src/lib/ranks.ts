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
  /** false: todavía no juega Ranked en esta temporada (va en el punto de salida). */
  played: boolean
}

export function sortByDate(matches: Match[]): Match[] {
  return [...matches].sort((a, b) => a.playedAt.localeCompare(b.playedAt))
}

/** ¿La partida es de la temporada actual? Sin fecha de inicio, todas cuentan. */
// Supabase y Osirion escriben las fechas distinto (+00:00 / .000Z): se comparan como fechas, no como texto.
export const inSeason = (m: Pick<Match, 'playedAt'>, seasonStart: string | null) => !seasonStart || Date.parse(m.playedAt) >= Date.parse(seasonStart)

/**
 * Punto de salida de un corredor en la temporada actual. Fortnite reinicia el Ranked en cada temporada:
 * quien ya estaba en la carrera antes de que empezara sale otra vez de Bronce I. Quien se unió ya empezada
 * la temporada sale del rango que puso al unirse.
 */
export function seasonBase(player: Player, seasonStart: string | null): { rankIndex: number; pct: number } {
  if (seasonStart && Date.parse(player.createdAt) < Date.parse(seasonStart)) return { rankIndex: 0, pct: 0 }
  return { rankIndex: player.startRank, pct: player.startPct }
}

export function standingOf(player: Player, matches: Match[], seasonStart: string | null = null): Standing {
  const own = sortByDate(matches.filter((m) => m.playerId === player.id && inSeason(m, seasonStart)))
  const last = own[own.length - 1]
  const { rankIndex, pct } = last ?? seasonBase(player, seasonStart)
  return { rankIndex, pct, score: score(rankIndex, pct), played: !!last }
}

// Cambio de puntuación de cada partida respecto a la anterior del mismo jugador.
// La primera partida de una temporada se compara con el punto de salida de esa temporada, no con la última de la pasada.
export function deltas(players: Player[], matches: Match[], seasonStart: string | null = null): Map<string, number> {
  const result = new Map<string, number>()
  for (const p of players) {
    let prev = score(p.startRank, p.startPct)
    let crossed = false
    for (const m of sortByDate(matches.filter((x) => x.playerId === p.id))) {
      if (!crossed && seasonStart && inSeason(m, seasonStart)) {
        crossed = true
        const base = seasonBase(p, seasonStart)
        prev = score(base.rankIndex, base.pct)
      }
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
