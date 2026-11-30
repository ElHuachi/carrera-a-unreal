import { deltas, formatDistance, MAX_SCORE, sortByDate, standingOf, type Standing } from './ranks'
import type { Match, Player, Snapshot } from './types'

export function isToday(iso: string): boolean {
  return new Date(iso).toDateString() === new Date().toDateString()
}

export interface PlayerStats {
  player: Player
  standing: Standing
  matches: Match[]
  today: number
  todayDelta: number
  streak: number
  toGoal: string
  position: number
  behindLeader: number
}

export function computeStats(snap: Snapshot) {
  const d = deltas(snap.players, snap.matches)
  const list: PlayerStats[] = snap.players.map((player) => {
    const own = sortByDate(snap.matches.filter((m) => m.playerId === player.id))
    const todays = own.filter((m) => isToday(m.playedAt))
    let streak = 0
    for (let i = own.length - 1; i >= 0 && (d.get(own[i].id) ?? 0) > 0; i--) streak++
    const standing = standingOf(player, snap.matches)
    return {
      player,
      standing,
      matches: own,
      today: todays.length,
      todayDelta: todays.reduce((sum, m) => sum + (d.get(m.id) ?? 0), 0),
      streak,
      toGoal: formatDistance(MAX_SCORE - standing.score),
      position: 0,
      behindLeader: 0,
    }
  })

  // Clasificación: más puntuación primero; empate → quien se unió antes.
  list.sort((a, b) => b.standing.score - a.standing.score || a.player.createdAt.localeCompare(b.player.createdAt))
  const top = list[0]?.standing.score ?? 0
  list.forEach((s, i) => {
    s.behindLeader = top - s.standing.score
    // Mismo puesto si empatan con el anterior.
    s.position = i > 0 && s.standing.score === list[i - 1].standing.score ? list[i - 1].position : i + 1
  })

  const byPlayer = new Map(list.map((s) => [s.player.id, s]))
  return { deltas: d, ranking: list, byPlayer }
}

export type Stats = ReturnType<typeof computeStats>
