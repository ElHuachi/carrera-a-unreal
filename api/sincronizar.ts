import { createClient } from '@supabase/supabase-js'
import { currentSeason, fetchRank, HttpError, lookupAccount, rankByName } from './_osirion.js'

/**
 * /api/sincronizar
 *   GET  ?usuario=NombreDeEpic → rango actual de esa cuenta (para comprobar el usuario en Ajustes y para el modo local).
 *   GET  ?temporada            → la temporada de Ranked que está corriendo (nombre, inicio y fin).
 *   POST                       → con Supabase: consulta el rango de todos los corredores que tienen usuario de Epic
 *                                y, si cambió, guarda una partida "sincronizada" con el rango nuevo.
 * El POST usa la service role key (SUPABASE_SERVICE_ROLE_KEY), que solo vive en el servidor de Vercel:
 * así nadie puede inventarse el rango de otro desde el navegador.
 */

declare const process: { env: Record<string, string | undefined> }

// Como mucho una sincronización cada 90 s, aunque haya varias personas con la web abierta.
const MIN_INTERVAL_MS = 90_000

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' } })

const fail = (e: unknown) => (e instanceof HttpError ? json({ error: e.message }, e.status) : json({ error: 'No se pudo consultar el rango.' }, 500))

export async function GET(request: Request): Promise<Response> {
  const params = new URL(request.url).searchParams
  if (params.has('temporada')) {
    try {
      return json(await currentSeason())
    } catch (e) {
      return fail(e)
    }
  }
  const name = params.get('usuario')?.trim() ?? ''
  if (name.length < 3 || name.length > 32) return json({ error: 'Escribe tu usuario de Epic (de 3 a 32 caracteres).' }, 400)
  try {
    return json(await rankByName(name))
  } catch (e) {
    return fail(e)
  }
}

interface PlayerRow {
  id: string
  epic_name: string | null
  epic_account_id: string | null
  start_rank: number
  start_pct: number
}

export async function POST(): Promise<Response> {
  const url = process.env.SUPABASE_URL ?? process.env.VITE_SUPABASE_URL
  let serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY ?? process.env.VITE_SUPABASE_SERVICE_ROLE_KEY
  if (!serviceKey) {
    try {
      const fsMod = await import('node:fs')
      const content = (fsMod as any).readFileSync((process as any).cwd() + '/.env.local', 'utf8')
      const m = content.match(/^SUPABASE_SERVICE_ROLE_KEY=(.+)$/m) || content.match(/^VITE_SUPABASE_SERVICE_ROLE_KEY=(.+)$/m)
      serviceKey = m ? m[1].trim() : undefined
    } catch {
      serviceKey = undefined
    }
  }
  if (!url || !serviceKey) return json({ error: 'Falta configurar SUPABASE_SERVICE_ROLE_KEY en Vercel.' }, 501)
  const db = createClient(url, serviceKey, { auth: { persistSession: false } })

  // Apartamos el turno: si alguien sincronizó hace poco, no repetimos.
  const cutoff = new Date(Date.now() - MIN_INTERVAL_MS).toISOString()
  const turn = await db
    .from('race')
    .update({ last_sync_at: new Date().toISOString() })
    .eq('id', 1)
    .or(`last_sync_at.is.null,last_sync_at.lt.${cutoff}`)
    .select('id')
  if (turn.error) return json({ error: turn.error.message }, 500)
  if (!turn.data?.length) return json({ skipped: true })

  const players = await db.from('players').select('id, epic_name, epic_account_id, start_rank, start_pct').not('epic_name', 'is', null)
  if (players.error) return json({ error: players.error.message }, 500)

  // Si Osirion no responde la temporada, seguimos igual: solo se pierde el caso de rango repetido entre temporadas.
  const seasonStart = await currentSeason().then((x) => new Date(x.start).getTime(), () => null)

  const results: { playerId: string; status: 'actualizado' | 'igual' | 'sin-ranked' | 'error'; message?: string }[] = []
  for (const p of (players.data ?? []) as PlayerRow[]) {
    try {
      let accountId = p.epic_account_id
      if (!accountId) {
        accountId = (await lookupAccount(p.epic_name!)).accountId
        await db.from('players').update({ epic_account_id: accountId }).eq('id', p.id)
      }
      const rank = await fetchRank(accountId)
      if (!rank) {
        results.push({ playerId: p.id, status: 'sin-ranked' })
        continue
      }
      const last = await db.from('matches').select('played_at, rank_index, pct').eq('player_id', p.id).order('played_at', { ascending: false }).limit(1).maybeSingle()
      if (last.error) throw new Error(last.error.message)
      const current = last.data ?? { played_at: null, rank_index: p.start_rank, pct: p.start_pct }
      const newer = !current.played_at || new Date(rank.updatedAt) > new Date(current.played_at)
      const changed = rank.rankIndex !== current.rank_index || rank.pct !== current.pct
      // Primer dato de una temporada nueva: se guarda aunque coincida con el último de la pasada.
      const firstOfSeason = seasonStart !== null && (!current.played_at || new Date(current.played_at).getTime() < seasonStart)
      if (!newer || (!changed && !firstOfSeason)) {
        results.push({ playerId: p.id, status: 'igual' })
        continue
      }
      const ins = await db.from('matches').insert({
        player_id: p.id,
        played_at: rank.updatedAt,
        placement: null,
        kills: 0,
        rank_index: rank.rankIndex,
        pct: rank.pct,
        note: 'Sincronizado con Fortnite',
        created_by: null,
      })
      if (ins.error) throw new Error(ins.error.message)
      results.push({ playerId: p.id, status: 'actualizado' })
    } catch (e) {
      results.push({ playerId: p.id, status: 'error', message: (e as Error).message })
    }
  }
  return json({ results })
}
