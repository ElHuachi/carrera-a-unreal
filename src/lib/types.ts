export type ColorId = 'amarillo' | 'magenta' | 'cian' | 'lima' | 'naranja' | 'violeta'

export interface Player {
  id: string
  name: string
  color: ColorId
  startRank: number
  startPct: number
  isOrganizer: boolean
  createdAt: string
  /** Usuario de Epic: si lo tiene, su rango se lee solo desde Fortnite (api/sincronizar). */
  epicName: string | null
}

export interface Race {
  seasonEnd: string | null
  stake: string
}

export interface Match {
  id: string
  playerId: string
  playedAt: string
  /** null = partida sincronizada sola desde Fortnite (no se sabe el lugar). */
  placement: number | null
  kills: number
  rankIndex: number
  pct: number
  togetherGroup: string | null
  note: string
  createdBy: string | null
}

export type NewMatch = Omit<Match, 'id' | 'createdBy'>

export interface Snapshot {
  players: Player[]
  race: Race
  matches: Match[]
}

// Sesión de este dispositivo: quién eres y el token que te dio el servidor al entrar con tu PIN.
export interface Session {
  playerId: string
  token: string
}

export interface JoinInput {
  inviteCode: string | null
  name: string
  color: ColorId
  pin: string
  startRank: number
  startPct: number
}

export interface ProfileInput {
  name: string
  color: ColorId
  startRank: number
  startPct: number
  newPin: string | null
}

export const MAX_PLAYERS = 6

/** Resultado de consultar el rango de una cuenta de Epic. */
export interface EpicRank {
  accountId: string
  displayName: string
  rank: { rankIndex: number; pct: number; updatedAt: string } | null
}
