export type ColorId = 'amarillo' | 'magenta' | 'cian' | 'lima' | 'naranja' | 'violeta'

export interface Player {
  id: string
  name: string
  color: ColorId
  startRank: number
  startPct: number
  isOrganizer: boolean
  createdAt: string
}

export interface Race {
  seasonEnd: string | null
  stake: string
}

export interface Match {
  id: string
  playerId: string
  playedAt: string
  placement: number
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
