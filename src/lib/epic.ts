import { sortByDate } from './ranks'
import type { EpicRank, Match, NewMatch, Player } from './types'

// Cada cuánto la web vuelve a preguntar el rango a Fortnite mientras está abierta.
export const SYNC_EVERY_MS = 3 * 60_000

export const SYNC_NOTE = 'Sincronizado con Fortnite'

/** Rango actual de una cuenta de Epic, vía nuestra función api/sincronizar (que consulta Osirion). */
export async function fetchEpicRank(epicName: string): Promise<EpicRank> {
  const res = await fetch(`/api/sincronizar?usuario=${encodeURIComponent(epicName.trim())}`)
  const body = await res.json().catch(() => ({}))
  if (!res.ok) throw new Error(body.error ?? 'No se pudo consultar el rango en Fortnite.')
  return body as EpicRank
}

/**
 * Si el rango que dice Fortnite es más nuevo que lo último registrado y es distinto, regresa la partida
 * "sincronizada" que hay que guardar. Si no hay nada nuevo, regresa null.
 */
export function syncedMatch(player: Player, matches: Match[], rank: EpicRank['rank'], seasonStart: string | null = null): NewMatch | null {
  if (!rank) return null
  const own = sortByDate(matches.filter((m) => m.playerId === player.id))
  const last = own[own.length - 1]
  const current = last ? { at: last.playedAt, rankIndex: last.rankIndex, pct: last.pct } : { at: null, rankIndex: player.startRank, pct: player.startPct }
  const newer = !current.at || new Date(rank.updatedAt) > new Date(current.at)
  const changed = rank.rankIndex !== current.rankIndex || rank.pct !== current.pct
  // Primer dato de una temporada nueva: se guarda aunque coincida con el último de la pasada.
  const firstOfSeason = !!seasonStart && (!current.at || Date.parse(current.at) < Date.parse(seasonStart))
  if (!newer || (!changed && !firstOfSeason)) return null
  return {
    playerId: player.id,
    playedAt: rank.updatedAt,
    placement: null,
    kills: 0,
    rankIndex: rank.rankIndex,
    pct: rank.pct,
    togetherGroup: null,
    note: SYNC_NOTE,
  }
}
