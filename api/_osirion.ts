/**
 * Consulta del rango de Ranked en la API pública de Osirion (https://fnapi.osirion.gg).
 * No es oficial de Epic. Mientras esté en beta no pide API key; el límite es 50 consultas por minuto.
 */

const BASE = 'https://fnapi.osirion.gg'

// Batalla campal y Cero construcción comparten el progreso desde 2026; si no aparece, probamos el modo viejo.
const MODES = ['ranked-br-combined', 'ranked-zb'] as const
const UNREAL = 21

export interface RankResult {
  rankIndex: number
  pct: number
  /** Cuándo progresó el rango por última vez (lo dice Epic). */
  updatedAt: string
}

export interface PlayerRank {
  accountId: string
  displayName: string
  rank: RankResult | null
}

interface Division {
  division: number
}
interface RankedMode {
  rankingType: string
  lastUpdatedAt: string | null
  currentDivision: Division | null
  promotionProgress: number | null
}

async function getJson<T>(path: string): Promise<T> {
  const res = await fetch(`${BASE}${path}`, { headers: { accept: 'application/json' } })
  if (res.status === 404) throw new HttpError(404, 'No existe ninguna cuenta de Epic con ese nombre.')
  if (res.status === 429) throw new HttpError(429, 'Demasiadas consultas a Osirion. Intenta en un minuto.')
  if (!res.ok) throw new HttpError(502, `Osirion respondió ${res.status}.`)
  return (await res.json()) as T
}

export class HttpError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message)
  }
}

export async function lookupAccount(displayName: string): Promise<{ accountId: string; displayName: string }> {
  const data = await getJson<{ success: boolean; accountId?: string; accountDetails?: { epic?: string | null } }>(
    `/v1/accounts/lookup-by-display-name?displayName=${encodeURIComponent(displayName)}`,
  )
  if (!data.success || !data.accountId) throw new HttpError(404, 'No existe ninguna cuenta de Epic con ese nombre.')
  return { accountId: data.accountId, displayName: data.accountDetails?.epic ?? displayName }
}

export async function fetchRank(accountId: string): Promise<RankResult | null> {
  const data = await getJson<{ success: boolean; modes?: RankedMode[] }>(`/v1/ranked/account-ranks?accountId=${encodeURIComponent(accountId)}`)
  for (const type of MODES) {
    const m = data.modes?.find((x) => x.rankingType === type)
    if (!m?.currentDivision || !m.lastUpdatedAt) continue
    // "ranked-zb" usa la escalera vieja de 18: Élite (15), Campeón (16), Unreal (17).
    let rankIndex = m.currentDivision.division
    if (type === 'ranked-zb' && rankIndex > 15) rankIndex = rankIndex === 16 ? 18 : UNREAL
    rankIndex = Math.max(0, Math.min(UNREAL, rankIndex))
    const pct = rankIndex >= UNREAL ? 0 : Math.max(0, Math.min(99, Math.round(m.promotionProgress ?? 0)))
    return { rankIndex, pct, updatedAt: m.lastUpdatedAt }
  }
  return null
}

export interface SeasonInfo {
  id: string
  name: string
  /** Inicio de la temporada de Ranked (ISO). Las partidas anteriores son de la temporada pasada. */
  start: string
  end: string | null
}

interface ModesResponse {
  modes?: { rankingType: string; seasons?: { seasonId: string; seasonNameShort?: string; seasonStart: string; seasonEnd?: string | null }[] }[]
}

// La temporada cambia pocas veces al año: la guardamos una hora en memoria del servidor.
let seasonCache: { at: number; value: SeasonInfo } | null = null

/** Temporada de Ranked que está corriendo ahora (la del modo de Batalla campal). */
export async function currentSeason(): Promise<SeasonInfo> {
  if (seasonCache && Date.now() - seasonCache.at < 3_600_000) return seasonCache.value
  const data = await getJson<ModesResponse>('/v1/ranked/modes?lang=es-419')
  const seasons = data.modes?.find((m) => m.rankingType === MODES[0])?.seasons ?? []
  const now = Date.now()
  const live = seasons.find((x) => new Date(x.seasonStart).getTime() <= now && (!x.seasonEnd || now < new Date(x.seasonEnd).getTime()))
  const pick = live ?? [...seasons].sort((a, b) => a.seasonStart.localeCompare(b.seasonStart)).filter((x) => new Date(x.seasonStart).getTime() <= now).pop()
  if (!pick) throw new HttpError(502, 'Osirion no dijo qué temporada está corriendo.')
  const value: SeasonInfo = {
    id: pick.seasonId,
    name: (pick.seasonNameShort ?? `Temporada ${pick.seasonId}`).replace(/:{2,}/g, ':'),
    start: pick.seasonStart,
    end: pick.seasonEnd ?? null,
  }
  seasonCache = { at: Date.now(), value }
  return value
}

export async function rankByName(displayName: string): Promise<PlayerRank> {
  const account = await lookupAccount(displayName)
  return { ...account, rank: await fetchRank(account.accountId) }
}
