import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import { COLOR_IDS, sameName, validPin } from './players'
import { UNREAL } from './ranks'
import { MAX_PLAYERS, type JoinInput, type Match, type NewMatch, type Player, type ProfileInput, type Race, type Session, type Snapshot } from './types'

export interface Store {
  mode: 'local' | 'supabase'
  load(): Promise<Snapshot>
  /** Unirse a la carrera. El primero en hacerlo la crea y es el organizador (no necesita invitación). */
  join(input: JoinInput): Promise<Session>
  login(playerId: string, pin: string): Promise<Session>
  logout(session: Session): Promise<void>
  addMatches(session: Session, matches: NewMatch[]): Promise<void>
  deleteMatch(session: Session, id: string): Promise<void>
  updateProfile(session: Session, profile: ProfileInput): Promise<void>
  adminUpdateProfile(session: Session, playerId: string, profile: ProfileInput): Promise<void>
  saveRace(session: Session, race: Race): Promise<void>
  getInvite(session: Session): Promise<string>
  resetInvite(session: Session): Promise<string>
  removePlayer(session: Session, playerId: string): Promise<void>
  subscribe(onChange: () => void): () => void
}

const EMPTY_RACE: Race = { seasonEnd: null, stake: '' }

// ---------- Sesión de este dispositivo ----------

const SESSION_KEY = 'carrera-unreal:session'

export function readSession(): Session | null {
  try {
    const raw = localStorage.getItem(SESSION_KEY)
    return raw ? (JSON.parse(raw) as Session) : null
  } catch {
    return null
  }
}

export function writeSession(session: Session | null) {
  try {
    if (session) localStorage.setItem(SESSION_KEY, JSON.stringify(session))
    else localStorage.removeItem(SESSION_KEY)
  } catch {
    // Sin almacenamiento: la sesión dura lo que dure la pestaña.
  }
}

// ---------- Validación común (el modo online la repite en el servidor) ----------

function checkProfile(players: Player[], selfId: string | null, name: string, color: string, startRank: number, startPct: number) {
  const clean = name.trim()
  if (clean.length < 1 || clean.length > 16) throw new Error('El nombre tiene que tener entre 1 y 16 letras.')
  if (players.some((p) => p.id !== selfId && sameName(p.name, clean))) throw new Error(`Ya hay alguien llamado ${clean}. Elige otro nombre.`)
  if (!COLOR_IDS.includes(color as never)) throw new Error('Elige un color de la lista.')
  if (players.some((p) => p.id !== selfId && p.color === color)) throw new Error('Ese color ya lo tiene otro corredor. Elige uno libre.')
  if (startRank < 0 || startRank > UNREAL || startPct < 0 || startPct > 99) throw new Error('El rango de salida no es válido.')
}

const randomHex = (bytes: number) => Array.from(crypto.getRandomValues(new Uint8Array(bytes)), (b) => b.toString(16).padStart(2, '0')).join('')

// ---------- Modo local: todo en localStorage (para probar sin Supabase) ----------

const LOCAL_KEY = 'carrera-unreal:v2'
const MAX_ATTEMPTS = 5
const LOCK_MINUTES = 10

interface LocalData {
  snap: Snapshot
  inviteCode: string
  pins: Record<string, string>
  attempts: Record<string, { failed: number; lockedUntil: number }>
  tokens: Record<string, string>
}

async function hashPin(playerId: string, pin: string): Promise<string> {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`${playerId}:${pin}`))
  return Array.from(new Uint8Array(buf), (b) => b.toString(16).padStart(2, '0')).join('')
}

function readLocal(): LocalData {
  try {
    const raw = localStorage.getItem(LOCAL_KEY)
    if (raw) return JSON.parse(raw)
  } catch {
    // Datos corruptos o almacenamiento bloqueado: empezamos de cero.
  }
  return { snap: { players: [], race: { ...EMPTY_RACE }, matches: [] }, inviteCode: randomHex(6), pins: {}, attempts: {}, tokens: {} }
}

function createLocalStore(): Store {
  const listeners = new Set<() => void>()
  const save = (data: LocalData) => {
    try {
      localStorage.setItem(LOCAL_KEY, JSON.stringify(data))
    } catch {
      throw new Error('No se pudo guardar en este navegador.')
    }
    listeners.forEach((l) => l())
  }
  const whoIs = (data: LocalData, session: Session) => {
    const id = data.tokens[session.token]
    if (!id || id !== session.playerId) throw new Error('Tu sesión ya caducó. Vuelve a entrar con tu PIN.')
    return data.snap.players.find((p) => p.id === id)!
  }
  const newSession = (data: LocalData, playerId: string): Session => {
    const token = randomHex(24)
    data.tokens[token] = playerId
    return { playerId, token }
  }

  return {
    mode: 'local',
    load: async () => readLocal().snap,
    async join(input) {
      const data = readLocal()
      const { players } = data.snap
      const first = players.length === 0
      if (!first && input.inviteCode !== data.inviteCode) throw new Error('El link de invitación no es válido o ya caducó. Pídele uno nuevo al organizador.')
      if (players.length >= MAX_PLAYERS) throw new Error(`La carrera ya tiene ${MAX_PLAYERS} corredores, que es el máximo.`)
      checkProfile(players, null, input.name, input.color, input.startRank, input.startPct)
      if (!validPin(input.pin)) throw new Error('El PIN tiene que ser de 4 números.')
      const player: Player = {
        id: crypto.randomUUID(),
        name: input.name.trim(),
        color: input.color,
        startRank: input.startRank,
        startPct: input.startPct,
        isOrganizer: first,
        createdAt: new Date().toISOString(),
      }
      players.push(player)
      data.pins[player.id] = await hashPin(player.id, input.pin)
      const session = newSession(data, player.id)
      save(data)
      return session
    },
    async login(playerId, pin) {
      const data = readLocal()
      const player = data.snap.players.find((p) => p.id === playerId)
      if (!player) throw new Error('Ese corredor ya no está en la carrera.')
      const a = data.attempts[playerId] ?? { failed: 0, lockedUntil: 0 }
      if (a.lockedUntil > Date.now()) throw new Error(`Demasiados intentos. Espera ${Math.ceil((a.lockedUntil - Date.now()) / 60000)} min y vuelve a intentarlo.`)
      if ((await hashPin(playerId, pin)) !== data.pins[playerId]) {
        a.failed += 1
        const left = MAX_ATTEMPTS - a.failed
        if (left <= 0) Object.assign(a, { failed: 0, lockedUntil: Date.now() + LOCK_MINUTES * 60000 })
        data.attempts[playerId] = a
        save(data)
        throw new Error(left <= 0 ? `PIN incorrecto. Entrada bloqueada ${LOCK_MINUTES} minutos.` : `PIN incorrecto. Te quedan ${left} ${left === 1 ? 'intento' : 'intentos'}.`)
      }
      delete data.attempts[playerId]
      const session = newSession(data, playerId)
      save(data)
      return session
    },
    async logout(session) {
      const data = readLocal()
      delete data.tokens[session.token]
      save(data)
    },
    async addMatches(session, matches) {
      const data = readLocal()
      const me = whoIs(data, session)
      for (const m of matches) {
        if (m.playerId !== me.id && !m.togetherGroup) throw new Error('Solo puedes registrar partidas de otros si jugaron juntos.')
        if (!data.snap.players.some((p) => p.id === m.playerId)) throw new Error('Uno de los compañeros ya no está en la carrera.')
      }
      data.snap.matches.push(...matches.map((m) => ({ ...m, id: crypto.randomUUID(), createdBy: me.id })))
      save(data)
    },
    async deleteMatch(session, id) {
      const data = readLocal()
      const me = whoIs(data, session)
      const match = data.snap.matches.find((m) => m.id === id)
      if (!match || match.createdBy !== me.id) throw new Error('Solo puedes borrar partidas que registraste tú.')
      data.snap.matches = data.snap.matches.filter((m) => m.id !== id)
      save(data)
    },
    async updateProfile(session, profile) {
      const data = readLocal()
      const me = whoIs(data, session)
      checkProfile(data.snap.players, me.id, profile.name, profile.color, profile.startRank, profile.startPct)
      if (profile.newPin !== null && !validPin(profile.newPin)) throw new Error('El PIN nuevo tiene que ser de 4 números.')
      Object.assign(me, { name: profile.name.trim(), color: profile.color, startRank: profile.startRank, startPct: profile.startPct })
      if (profile.newPin) data.pins[me.id] = await hashPin(me.id, profile.newPin)
      save(data)
    },
    async adminUpdateProfile(session, playerId, profile) {
      const data = readLocal()
      const me = whoIs(data, session)
      if (!me.isOrganizer) throw new Error('Solo el organizador puede editar corredores.')
      const target = data.snap.players.find((p) => p.id === playerId)
      if (!target) throw new Error('Ese corredor ya no está en la carrera.')
      checkProfile(data.snap.players, target.id, profile.name, profile.color, profile.startRank, profile.startPct)
      if (profile.newPin !== null && !validPin(profile.newPin)) throw new Error('El PIN nuevo tiene que ser de 4 números.')
      Object.assign(target, { name: profile.name.trim(), color: profile.color, startRank: profile.startRank, startPct: profile.startPct })
      if (profile.newPin) data.pins[target.id] = await hashPin(target.id, profile.newPin)
      save(data)
    },
    async saveRace(session, race) {
      const data = readLocal()
      if (!whoIs(data, session).isOrganizer) throw new Error('Solo el organizador puede cambiar las reglas.')
      data.snap.race = race
      save(data)
    },
    async getInvite(session) {
      const data = readLocal()
      if (!whoIs(data, session).isOrganizer) throw new Error('Solo el organizador puede ver el link de invitación.')
      return data.inviteCode
    },
    async resetInvite(session) {
      const data = readLocal()
      if (!whoIs(data, session).isOrganizer) throw new Error('Solo el organizador puede cambiar el link de invitación.')
      data.inviteCode = randomHex(6)
      save(data)
      return data.inviteCode
    },
    async removePlayer(session, playerId) {
      const data = readLocal()
      const me = whoIs(data, session)
      if (!me.isOrganizer) throw new Error('Solo el organizador puede quitar corredores.')
      if (playerId === me.id) throw new Error('No puedes quitarte a ti mismo.')
      data.snap.players = data.snap.players.filter((p) => p.id !== playerId)
      data.snap.matches = data.snap.matches.filter((m) => m.playerId !== playerId)
      for (const [t, id] of Object.entries(data.tokens)) if (id === playerId) delete data.tokens[t]
      delete data.pins[playerId]
      save(data)
    },
    subscribe(onChange) {
      listeners.add(onChange)
      const onStorage = (e: StorageEvent) => e.key === LOCAL_KEY && onChange()
      window.addEventListener('storage', onStorage)
      return () => {
        listeners.delete(onChange)
        window.removeEventListener('storage', onStorage)
      }
    },
  }
}

// ---------- Modo online: Supabase (datos compartidos en tiempo real) ----------
// Las escrituras van por funciones del servidor (supabase/schema.sql) que comprueban el token del PIN.

interface PlayerRow {
  id: string
  name: string
  color: Player['color']
  start_rank: number
  start_pct: number
  is_organizer: boolean
  created_at: string
}

interface MatchRow {
  id: string
  player_id: string
  played_at: string
  placement: number
  kills: number
  rank_index: number
  pct: number
  together_group: string | null
  note: string
  created_by: string | null
}

const toPlayer = (r: PlayerRow): Player => ({
  id: r.id,
  name: r.name,
  color: r.color,
  startRank: r.start_rank,
  startPct: r.start_pct,
  isOrganizer: r.is_organizer,
  createdAt: r.created_at,
})

const toMatch = (r: MatchRow): Match => ({
  id: r.id,
  playerId: r.player_id,
  playedAt: r.played_at,
  placement: r.placement,
  kills: r.kills,
  rankIndex: r.rank_index,
  pct: r.pct,
  togetherGroup: r.together_group,
  note: r.note ?? '',
  createdBy: r.created_by,
})

function check<T>(res: { data: T; error: { message: string } | null }): T {
  if (res.error) throw new Error(res.error.message)
  return res.data
}

function createSupabaseStore(db: SupabaseClient): Store {
  const rpc = async <T>(fn: string, args: Record<string, unknown>) => check(await db.rpc(fn, args)) as T

  return {
    mode: 'supabase',
    async load() {
      const [players, race, matches] = await Promise.all([
        db.from('players').select('*').order('created_at'),
        db.from('race').select('season_end, stake').eq('id', 1).maybeSingle(),
        db.from('matches').select('*').order('played_at'),
      ])
      const r = check(race)
      return {
        players: (check(players) ?? []).map(toPlayer),
        race: r ? { seasonEnd: r.season_end, stake: r.stake ?? '' } : { ...EMPTY_RACE },
        matches: (check(matches) ?? []).map(toMatch),
      }
    },
    async join(i) {
      return rpc<Session>('join_race', {
        p_code: i.inviteCode,
        p_name: i.name.trim(),
        p_color: i.color,
        p_pin: i.pin,
        p_start_rank: i.startRank,
        p_start_pct: i.startPct,
      })
    },
    async login(playerId, pin) {
      const res = await rpc<Session & { error?: string }>('login', { p_player: playerId, p_pin: pin })
      if (res.error) throw new Error(res.error)
      return res
    },
    async logout(s) {
      await rpc('logout', { p_token: s.token })
    },
    async addMatches(s, matches) {
      await rpc('add_matches', {
        p_token: s.token,
        p_matches: matches.map((m) => ({
          player_id: m.playerId,
          played_at: m.playedAt,
          placement: m.placement,
          kills: m.kills,
          rank_index: m.rankIndex,
          pct: m.pct,
          together_group: m.togetherGroup,
          note: m.note,
        })),
      })
    },
    async deleteMatch(s, id) {
      await rpc('delete_match', { p_token: s.token, p_id: id })
    },
    async updateProfile(s, p) {
      await rpc('update_profile', {
        p_token: s.token,
        p_name: p.name.trim(),
        p_color: p.color,
        p_start_rank: p.startRank,
        p_start_pct: p.startPct,
        p_new_pin: p.newPin,
      })
    },
    async adminUpdateProfile(s, playerId, p) {
      await rpc('admin_update_profile', {
        p_token: s.token,
        p_player: playerId,
        p_name: p.name.trim(),
        p_color: p.color,
        p_start_rank: p.startRank,
        p_start_pct: p.startPct,
        p_new_pin: p.newPin,
      })
    },
    async saveRace(s, r) {
      await rpc('save_race', { p_token: s.token, p_season_end: r.seasonEnd, p_stake: r.stake })
    },
    getInvite: (s) => rpc<string>('get_invite', { p_token: s.token }),
    resetInvite: (s) => rpc<string>('reset_invite', { p_token: s.token }),
    async removePlayer(s, playerId) {
      await rpc('remove_player', { p_token: s.token, p_player: playerId })
    },
    subscribe(onChange) {
      const channel = db
        .channel('carrera')
        .on('postgres_changes', { event: '*', schema: 'public', table: 'matches' }, onChange)
        .on('postgres_changes', { event: '*', schema: 'public', table: 'players' }, onChange)
        .on('postgres_changes', { event: '*', schema: 'public', table: 'race' }, onChange)
        .subscribe()
      return () => {
        db.removeChannel(channel)
      }
    },
  }
}

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined
const key = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined

export const store: Store = url && key ? createSupabaseStore(createClient(url, key, { auth: { persistSession: false } })) : createLocalStore()
