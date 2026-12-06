/**
 * Temporada de Ranked que está corriendo. Fortnite reinicia los rangos en cada temporada, así que la carrera
 * solo cuenta las partidas desde que empezó. La fecha sale de Osirion vía api/sincronizar?temporada.
 */

export interface Season {
  id: string
  name: string
  /** Inicio (ISO). */
  start: string
  end: string | null
}

const KEY = 'carrera-unreal:temporada'
// Cada cuánto se vuelve a preguntar mientras la web está abierta (por si la temporada cambia en ese rato).
export const SEASON_REFRESH_MS = 30 * 60_000

/** Última temporada conocida en este navegador; sirve mientras responde la API o si no responde. */
export function readCachedSeason(): Season | null {
  try {
    const raw = localStorage.getItem(KEY)
    return raw ? (JSON.parse(raw) as Season) : null
  } catch {
    return null
  }
}

export async function fetchSeason(): Promise<Season> {
  const res = await fetch('/api/sincronizar?temporada=1')
  const body = await res.json().catch(() => ({}))
  if (!res.ok || !body.start) throw new Error(body.error ?? 'No se pudo saber qué temporada está corriendo.')
  const season = body as Season
  try {
    localStorage.setItem(KEY, JSON.stringify(season))
  } catch {
    // Sin almacenamiento: se vuelve a pedir la próxima vez.
  }
  return season
}
