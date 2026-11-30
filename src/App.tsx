import { History, LogIn, Mountain, Plus, Settings } from 'lucide-react'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { formatDelta } from './lib/ranks'
import { byId, jersey } from './lib/players'
import { computeStats } from './lib/stats'
import { readSession, store, writeSession } from './lib/store'
import type { Session, Snapshot } from './lib/types'
import { GateView } from './views/GateView'
import { HistoryView } from './views/HistoryView'
import { LogView } from './views/LogView'
import { RaceView } from './views/RaceView'
import { SettingsView } from './views/SettingsView'

type View = 'race' | 'log' | 'history' | 'settings'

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

  const stats = useMemo(() => (snap ? computeStats(snap) : null), [snap])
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
      <main className="mx-auto max-w-md space-y-4 px-4 py-16">
        <h1 className="font-display text-4xl font-extrabold uppercase">No se pudo cargar la carrera</h1>
        <p className="text-muted">{loadError}</p>
        <button type="button" onClick={reload} className="min-h-11 rounded-xl bg-fg px-5 font-display text-lg font-bold text-ink uppercase">
          Reintentar
        </button>
      </main>
    )
  if (!snap || !stats) return null

  if (!me && (!watching || snap.players.length === 0)) {
    return (
      <GateView
        snap={snap}
        inviteCode={inviteCode}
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

  const tabs: { id: View; label: string; icon: typeof Mountain }[] = [
    { id: 'race', label: 'Carrera', icon: Mountain },
    { id: 'history', label: 'Historial', icon: History },
    { id: 'settings', label: 'Ajustes', icon: Settings },
  ]

  return (
    <div className="mx-auto min-h-dvh max-w-2xl px-4 pt-[max(1.25rem,env(safe-area-inset-top))] pb-32">
      <header className="mb-8 flex items-center justify-between gap-4">
        <button type="button" onClick={() => go('race')} className="font-display text-xl font-extrabold tracking-wide uppercase">
          Carrera a <span className="text-p1">Unreal</span>
        </button>
        <span className="flex items-center gap-2 rounded-full px-3 py-1 font-display text-sm font-semibold tracking-wide text-muted uppercase ring-1 ring-line">
          {me ? (
            <>
              <span aria-hidden className="size-2.5 rounded-full" style={{ background: jersey(me).hex }} />
              {me.name}
            </>
          ) : (
            'Solo viendo'
          )}
        </span>
      </header>

      <main>
        {view === 'race' && <RaceView snap={snap} stats={stats} me={me} onLog={() => go('log')} onInvite={() => go('settings')} onEnter={enter} />}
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
        {view === 'settings' && (
          <SettingsView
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

      {toast && (
        <div role="status" className="fixed inset-x-4 bottom-24 z-20 mx-auto max-w-md rounded-xl bg-fg px-4 py-3 text-center font-display text-lg font-bold text-ink uppercase shadow-[0_8px_24px_rgb(0_0_0/0.35)]">
          {toast}
        </div>
      )}

      {view !== 'log' && (
        <nav className="fixed inset-x-0 bottom-0 z-10 border-t border-line bg-ink/95 px-4 pt-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] backdrop-blur">
          <div className="mx-auto flex max-w-2xl items-center gap-2">
            {tabs.map(({ id, label, icon: Icon }) => (
              <button
                key={id}
                type="button"
                onClick={() => go(id)}
                aria-current={view === id ? 'page' : undefined}
                className={`flex min-h-12 min-w-14 flex-col items-center justify-center gap-0.5 rounded-lg px-2 text-xs font-medium transition-colors ${view === id ? 'text-fg' : 'text-muted hover:text-fg'}`}
              >
                <Icon size={20} aria-hidden />
                {label}
              </button>
            ))}
            {me ? (
              <button
                type="button"
                onClick={() => go('log')}
                className="ml-auto flex min-h-12 items-center gap-2 rounded-xl px-5 font-display text-lg font-extrabold uppercase"
                style={{ background: jersey(me).hex, color: jersey(me).onHex }}
              >
                <Plus size={20} aria-hidden /> Registrar
              </button>
            ) : (
              <button type="button" onClick={enter} className="ml-auto flex min-h-12 items-center gap-2 rounded-xl bg-fg px-5 font-display text-lg font-extrabold text-ink uppercase">
                <LogIn size={20} aria-hidden /> Entrar
              </button>
            )}
          </div>
        </nav>
      )}
    </div>
  )
}
