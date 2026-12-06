import { History, LogIn, Mountain, Plus, Search, Settings } from 'lucide-react'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { formatDelta } from './lib/ranks'
import { byId, dorsal, jersey } from './lib/players'
import { Bib } from './components/Bib'
import { primaryButton } from './components/controls'
import { SYNC_EVERY_MS } from './lib/epic'
import { fetchSeason, readCachedSeason, SEASON_REFRESH_MS, type Season } from './lib/season'
import { computeStats } from './lib/stats'
import { readSession, store, writeSession } from './lib/store'
import type { Session, Snapshot } from './lib/types'
import { GateView } from './views/GateView'
import { LandingView } from './views/LandingView'
import { HistoryView } from './views/HistoryView'
import { LogView } from './views/LogView'
import { RaceView } from './views/RaceView'
import { SettingsView } from './views/SettingsView'
import { TrackerView } from './views/TrackerView'

type View = 'race' | 'log' | 'history' | 'settings' | 'tracker'

// Lee ?invitacion=CODIGO una sola vez y lo quita de la barra de direcciones.
function takeInviteCode(): string | null {
  const params = new URLSearchParams(window.location.search)
  const code = params.get('invitacion')
  if (code) {
    params.delete('invitacion')
    const rest = params.toString()
    window.history.replaceState(null, '', window.location.pathname + (rest ? `?${rest}` : ''))
  }
  return code
}

export default function App() {
  const [snap, setSnap] = useState<Snapshot | null>(null)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [session, setSession] = useState<Session | null>(readSession)
  const [inviteCode, setInviteCode] = useState<string | null>(takeInviteCode)
  const [watching, setWatching] = useState(false)
  // La portada se ve al llegar sin sesión; quien trae link de invitación va directo a unirse.
  const [landing, setLanding] = useState(() => inviteCode === null)
  const [view, setView] = useState<View>('race')
  const [toast, setToast] = useState<string | null>(null)

  const reload = useCallback(() => {
    store
      .load()
      .then((s) => {
        setSnap(s)
        setLoadError(null)
      })
      .catch((e: Error) => setLoadError(e.message))
  }, [])

  useEffect(() => {
    reload()
    return store.subscribe(reload)
  }, [reload])

  useEffect(() => {
    if (!toast) return
    const t = setTimeout(() => setToast(null), 3200)
    return () => clearTimeout(t)
  }, [toast])

  // Rango automático: si alguien tiene usuario de Epic, cada pocos minutos se consulta Fortnite y se mueven las barras.
  const [syncedAt, setSyncedAt] = useState<number | null>(null)
  const linked = snap?.players.filter((p) => p.epicName).map((p) => `${p.id}:${p.epicName}`).join('|') ?? ''
  useEffect(() => {
    if (!linked) return
    let cancelled = false
    let running = false
    const tick = async () => {
      if (running || document.hidden) return
      running = true
      try {
        const r = await store.syncRanks()
        if (cancelled || !r.available) return
        setSyncedAt(Date.now())
        if (r.updated > 0) {
          setToast(r.updated === 1 ? 'Rango actualizado desde Fortnite' : `${r.updated} rangos actualizados desde Fortnite`)
          if (store.mode === 'supabase') reload()
        }
      } catch {
        // Sin conexión o Osirion caído: se reintenta en la siguiente vuelta.
      } finally {
        running = false
      }
    }
    tick()
    const id = setInterval(tick, SYNC_EVERY_MS)
    document.addEventListener('visibilitychange', tick)
    return () => {
      cancelled = true
      clearInterval(id)
      document.removeEventListener('visibilitychange', tick)
    }
  }, [linked, reload])

  // Temporada de Ranked: al cambiar, la carrera vuelve a empezar (solo cuentan las partidas desde su inicio).
  const [season, setSeason] = useState<Season | null>(readCachedSeason)
  useEffect(() => {
    const load = () => fetchSeason().then(setSeason, () => {})
    load()
    const id = setInterval(load, SEASON_REFRESH_MS)
    return () => clearInterval(id)
  }, [])

  const stats = useMemo(() => (snap ? computeStats(snap, season?.start ?? null) : null), [snap, season])
  const me = snap && session ? (byId(snap.players, session.playerId) ?? null) : null

  // Si el organizador te ha quitado de la carrera, la sesión de este dispositivo ya no vale.
  useEffect(() => {
    if (snap && session && !me) {
      writeSession(null)
      setSession(null)
    }
  }, [snap, session, me])

  // Tras escribir en Supabase recargamos al momento, sin esperar al aviso en tiempo real.
  const after = async (fn: () => Promise<unknown>) => {
    await fn()
    if (store.mode === 'supabase') reload()
  }

  const go = (v: View) => {
    setView(v)
    window.scrollTo({ top: 0 })
  }

  if (loadError && !snap)
    return (
      <div className="mx-auto max-w-md px-4 py-16">
        <main className="panel space-y-4 px-6 py-8">
          <h1 className="rubric text-5xl">No se pudo cargar la carrera</h1>
          <p className="text-muted">{loadError}</p>
          <button type="button" onClick={reload} className={primaryButton}>
            Reintentar
          </button>
        </main>
      </div>
    )
  if (!snap || !stats) return null

  if (!me && landing && !watching) {
    return (
      <LandingView
        snap={snap}
        stats={stats}
        onStart={() => {
          setLanding(false)
          window.scrollTo({ top: 0 })
        }}
        onWatch={() => {
          setLanding(false)
          setWatching(true)
          window.scrollTo({ top: 0 })
        }}
      />
    )
  }

  if (!me && (!watching || snap.players.length === 0)) {
    return (
      <GateView
        snap={snap}
        inviteCode={inviteCode}
        onBack={inviteCode ? undefined : () => setLanding(true)}
        onWatch={() => setWatching(true)}
        onSession={(s) => {
          writeSession(s)
          setSession(s)
          setInviteCode(null)
          setWatching(false)
          go('race')
          reload()
        }}
      />
    )
  }

  const standings = new Map(stats.ranking.map((s) => [s.player.id, s.standing]))
  const enter = () => setWatching(false)

  const editMatch = async (id: string, kills: number, placement: number | null) => {
    if (!session) return
    await after(() => store.updateMatch(session, id, kills, placement))
    setToast('Partida actualizada')
  }

  const syncNow = async () => {
    try {
      const r = await store.syncRanks()
      if (!r.available) {
        setToast('La sincronización con Fortnite no está disponible.')
        return
      }
      if (store.mode === 'supabase') reload()
      setToast(r.updated > 0 ? (r.updated === 1 ? 'Rango actualizado desde Fortnite' : `${r.updated} rangos actualizados desde Fortnite`) : 'Sin cambios desde Fortnite')
    } catch (e) {
      setToast(`No se pudo actualizar: ${(e as Error).message}`)
    }
  }

  const tabs: { id: View; label: string; icon: typeof Mountain }[] = [
    { id: 'race', label: 'Carrera', icon: Mountain },
    { id: 'history', label: 'Historial', icon: History },
    { id: 'tracker', label: 'Tracker', icon: Search },
    { id: 'settings', label: 'Ajustes', icon: Settings },
  ]

  return (
    <div className="mx-auto min-h-dvh max-w-2xl px-4 pt-[max(1.25rem,env(safe-area-inset-top))] pb-32">
      <header className="mb-6 sm:mb-8">
        <div className="flex items-end justify-between gap-3 pb-3">
          <button type="button" onClick={() => go('race')} className="on-art text-left font-display text-[2.6rem] leading-[0.8] font-black tracking-[-0.01em] uppercase italic sm:text-[3.2rem]">
          <span className="text-gold">Unreal</span> Rush
          </button>
          {me ? (
            <span className="flex items-center gap-2.5 rounded-xl bg-ink/55 py-1.5 pr-1.5 pl-3 ring-1 ring-white/25 backdrop-blur-md">
              <span className="text-right font-sans leading-tight text-white">
                <span className="block text-xs font-bold tracking-[0.12em] text-white/70 uppercase">Jugador</span>
                <span className="block text-lg font-extrabold uppercase">{me.name}</span>
              </span>
              <Bib player={me} number={dorsal(snap.players, me.id)} />
            </span>
          ) : (
            <span className="on-art font-sans text-sm font-bold tracking-[0.12em] uppercase">Solo viendo</span>
          )}
        </div>
        <div className="flex justify-between gap-3 border-t-2 border-white/40 pt-2 font-sans text-[0.8rem] font-bold tracking-[0.1em] text-white/85 uppercase [text-shadow:0_1px_2px_rgb(5_10_46/0.6)]">
          <span>Ranked Zero Build · Bronce → Unreal</span>
          <span className="shrink-0">{new Date().toLocaleDateString('es-MX', { day: 'numeric', month: 'short' }).replace('.', '')}</span>
        </div>
      </header>

      <main className="panel px-4 pt-7 pb-9 sm:px-8 sm:pt-9">
        {view === 'race' && <RaceView snap={snap} stats={stats} me={me} season={season} syncedAt={syncedAt} onLog={() => go('log')} onInvite={() => go('settings')} onEnter={enter} onSync={syncNow} onEditMatch={editMatch} />}
        {view === 'log' && me && session && (
          <LogView
            snap={snap}
            standings={standings}
            me={me}
            onCancel={() => go('race')}
            onSave={async (matches, delta) => {
              await after(() => store.addMatches(session, matches))
              setToast(matches.length > 1 ? `${matches.length} partidas guardadas` : `Partida guardada · ${formatDelta(delta)}`)
              go('race')
            }}
          />
        )}
        {view === 'history' && <HistoryView snap={snap} deltas={stats.deltas} me={me} onDelete={(id) => after(() => store.deleteMatch(session!, id))} />}
        {view === 'tracker' && <TrackerView />}
        {view === 'settings' && (
          <SettingsView
            onSynced={reload}
            snap={snap}
            me={me}
            session={session}
            onEnter={enter}
            onLogout={async () => {
              if (session) await store.logout(session).catch(() => {})
              writeSession(null)
              setSession(null)
              go('race')
            }}
          />
        )}
      </main>

      <p className="mt-6 px-2 text-center font-sans text-xs font-bold tracking-wide text-white/75 uppercase [text-shadow:0_1px_2px_rgb(5_10_46/0.8)]">
        Proyecto de fans, sin relación con Epic Games. Fortnite e imágenes del juego © Epic Games.
      </p>

      {toast && (
        <div
          role="status"
          className="fixed inset-x-4 bottom-24 z-20 mx-auto max-w-md bg-ink px-4 py-3 text-center font-display text-2xl font-extrabold text-paper uppercase shadow-[0_10px_24px_-6px_rgb(40_30_15/0.45)]"
        >
          {toast}
        </div>
      )}

      {view !== 'log' && (
        <nav className="fixed inset-x-0 bottom-0 z-10 border-t-[3px] border-cota bg-paper/95 px-4 pt-1.5 pb-[max(0.5rem,env(safe-area-inset-bottom))] shadow-[0_-12px_30px_-10px_rgb(3_6_40/0.6)] backdrop-blur-md">
          <div className="mx-auto flex max-w-2xl items-center gap-1">
            {tabs.map(({ id, label, icon: Icon }) => (
              <button
                key={id}
                type="button"
                onClick={() => go(id)}
                aria-current={view === id ? 'page' : undefined}
                className={`relative flex min-h-12 min-w-15 flex-col items-center justify-center gap-0.5 px-2 font-sans text-[0.8rem] font-extrabold tracking-[0.08em] uppercase transition-colors ${view === id ? 'text-ink' : 'text-muted hover:text-ink'}`}
              >
                <Icon size={20} strokeWidth={view === id ? 2.5 : 2} aria-hidden />
                {label}
                {view === id && <span aria-hidden className="absolute inset-x-2 -top-1.5 h-[3px] bg-cota" />}
              </button>
            ))}
            {me ? (
              <button
                type="button"
                onClick={() => go('log')}
                className="ml-auto flex min-h-12 items-center gap-2 px-5 font-display text-[1.4rem] font-black text-ink uppercase ring-2 ring-ink transition-transform active:translate-y-px"
                style={{ background: jersey(me).hex }}
              >
                <Plus size={22} strokeWidth={3} aria-hidden /> Registrar
              </button>
            ) : (
              <button type="button" onClick={enter} className={`ml-auto ${primaryButton}`}>
                <LogIn size={20} aria-hidden /> Entrar
              </button>
            )}
          </div>
        </nav>
      )}
    </div>
  )
}
