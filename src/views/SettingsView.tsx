import { Copy, Crown, RefreshCw, Share2 } from 'lucide-react'
import { useEffect, useState } from 'react'
import { ColorPicker, Field, ghostButton, inputClass, PinInput, primaryButton, RankPicker } from '../components/controls'
import { Bib } from '../components/Bib'
import { fetchEpicRank } from '../lib/epic'
import { dorsal, validPin } from '../lib/players'
import { rankLabel } from '../lib/ranks'
import { store } from '../lib/store'
import { MAX_PLAYERS, type Player, type ProfileInput, type Race, type Session, type Snapshot } from '../lib/types'

const sectionTitle = 'rubric text-[1.9rem]'

type SaveState = { kind: 'idle' | 'saving' | 'saved' } | { kind: 'error'; message: string }

function SaveButton({ disabled, state }: { disabled: boolean; state: SaveState }) {
  return (
    <div className="flex flex-wrap items-center gap-3">
      <button type="submit" disabled={disabled || state.kind === 'saving'} className={primaryButton}>
        {state.kind === 'saving' ? 'Guardando…' : 'Guardar cambios'}
      </button>
      {state.kind === 'saved' && disabled && <span className="font-sans font-bold tracking-wide text-up uppercase">Guardado</span>}
      {state.kind === 'error' && (
        <span role="alert" className="text-sm text-down">
          {state.message}
        </span>
      )}
    </div>
  )
}

async function run(setState: (s: SaveState) => void, fn: () => Promise<void>) {
  setState({ kind: 'saving' })
  try {
    await fn()
    setState({ kind: 'saved' })
  } catch (err) {
    setState({ kind: 'error', message: (err as Error).message })
  }
}

function ProfileForm({ me, snap, session, hasMatches }: { me: Player; snap: Snapshot; session: Session; hasMatches: boolean }) {
  const initialValue: ProfileInput = { name: me.name, color: me.color, startRank: me.startRank, startPct: me.startPct, newPin: null }
  const [value, setValue] = useState(initialValue)
  const [pin2, setPin2] = useState('')
  const [state, setState] = useState<SaveState>({ kind: 'idle' })
  const changingPin = value.newPin !== null && value.newPin !== ''
  const dirty = JSON.stringify({ ...value, newPin: changingPin ? value.newPin : null }) !== JSON.stringify(initialValue)

  function submit(e: React.FormEvent) {
    e.preventDefault()
    if (changingPin && !validPin(value.newPin!)) return setState({ kind: 'error', message: 'El PIN nuevo tiene que ser de 4 números.' })
    if (changingPin && value.newPin !== pin2) return setState({ kind: 'error', message: 'Los dos PIN nuevos no coinciden.' })
    run(setState, async () => {
      await store.updateProfile(session, { ...value, newPin: changingPin ? value.newPin : null })
      setValue((v) => ({ ...v, newPin: null }))
      setPin2('')
    })
  }

  return (
    <form onSubmit={submit} className="space-y-6">
      <Field label="Nombre">
        <input aria-label="Nombre" value={value.name} maxLength={16} onChange={(e) => setValue({ ...value, name: e.target.value })} className={inputClass} />
      </Field>
      <Field label="Color">
        <ColorPicker value={value.color} taken={snap.players.filter((p) => p.id !== me.id).map((p) => p.color)} onChange={(color) => setValue({ ...value, color })} />
      </Field>
      <Field
        label="Rango de salida"
        help={`El rango que tenías al empezar la carrera. Es el punto de partida para calcular cuánto llevas subido.${hasMatches ? ' Si lo cambias, se recalcula lo que subiste en cada partida.' : ''}`}
      >
        <RankPicker rankIndex={value.startRank} pct={value.startPct} onChange={(startRank, startPct) => setValue({ ...value, startRank, startPct })} />
      </Field>
      <Field label="Cambiar PIN" hint="Opcional" help="Déjalo vacío para seguir con el mismo.">
        <div className="flex flex-wrap gap-3">
          <PinInput label="PIN nuevo" value={value.newPin ?? ''} onChange={(newPin) => setValue({ ...value, newPin })} />
          {changingPin && <PinInput label="Repite el PIN nuevo" value={pin2} onChange={setPin2} />}
        </div>
      </Field>
      <SaveButton disabled={!dirty || !value.name.trim()} state={state} />
    </form>
  )
}

// Tu usuario de Epic: con él la web lee tu rango de Fortnite y mueve tu barra sola.
function EpicForm({ me, session, onSynced }: { me: Player; session: Session; onSynced: () => void }) {
  const [name, setName] = useState(me.epicName ?? '')
  const [state, setState] = useState<SaveState>({ kind: 'idle' })
  const [found, setFound] = useState<string | null>(null)
  const clean = name.trim()
  const dirty = clean !== (me.epicName ?? '')

  function submit(e: React.FormEvent) {
    e.preventDefault()
    setFound(null)
    run(setState, async () => {
      if (clean) {
        // Primero comprobamos que la cuenta exista, para no guardar un nombre mal escrito.
        const epic = await fetchEpicRank(clean)
        setFound(epic.rank ? `Encontramos a ${epic.displayName}: ${rankLabel(epic.rank.rankIndex, epic.rank.pct)}.` : `Encontramos a ${epic.displayName}, pero todavía no juega Ranked esta temporada.`)
        await store.setEpicName(session, me.id, epic.displayName)
      } else {
        await store.setEpicName(session, me.id, null)
      }
      await store.syncRanks()
      onSynced()
    })
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      <Field
        label="Usuario de Epic"
        hint="Opcional"
        help="Con tu usuario de Epic, la web lee tu rango de Ranked directo de Fortnite y tu barra se actualiza sola cada pocos minutos. Déjalo vacío para registrar todo a mano."
      >
        <input
          aria-label="Usuario de Epic"
          value={name}
          maxLength={32}
          autoComplete="off"
          spellCheck={false}
          placeholder="Como aparece en Fortnite"
          onChange={(e) => setName(e.target.value)}
          className={inputClass}
        />
      </Field>
      {found && <p className="font-sans font-bold tracking-wide text-up uppercase">{found}</p>}
      <SaveButton disabled={!dirty || (clean.length > 0 && clean.length < 3)} state={state} />
      <p className="text-sm text-muted italic">El rango se consulta con la API pública de Osirion (fnapi.osirion.gg), que no es oficial de Epic.</p>
    </form>
  )
}

function InviteBox({ session }: { session: Session }) {
  const [code, setCode] = useState<string | null>(null)
  const [msg, setMsg] = useState<string | null>(null)
  const [confirmReset, setConfirmReset] = useState(false)

  useEffect(() => {
    store.getInvite(session).then(setCode, (e: Error) => setMsg(e.message))
  }, [session])

  const link = code ? `${window.location.origin}${window.location.pathname}?invitacion=${code}` : ''
  const shareText = `Únete a nuestra carrera a Unreal: ${link}`

  return (
    <div className="space-y-3">
      <p className="text-muted">
        Manda este link a tus amigos por WhatsApp o Discord. Al abrirlo, cada quien pone su nombre, su color y un PIN. Pueden ser hasta {MAX_PLAYERS}.
      </p>
      <p className="bg-[#fbf8f0] px-4 py-3 font-mono text-sm break-all ring-1 ring-ink/60">{code ? link : 'Cargando…'}</p>
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          disabled={!code}
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(link)
              setMsg('Link copiado. Pégalo en el chat del grupo.')
            } catch {
              setMsg('No se pudo copiar. Deja presionado el link para copiarlo a mano.')
            }
          }}
          className={primaryButton}
        >
          <Copy size={18} aria-hidden /> Copiar link
        </button>
        {'share' in navigator && (
          <button type="button" disabled={!code} onClick={() => navigator.share({ text: shareText }).catch(() => {})} className={ghostButton}>
            <Share2 size={18} aria-hidden /> Compartir
          </button>
        )}
      </div>
      {msg && (
        <p role="status" className="text-sm text-up">
          {msg}
        </p>
      )}
      {confirmReset ? (
        <div className="space-y-3 border-y border-ink py-3">
          <p className="text-sm">El link actual va a dejar de funcionar. Úsalo si se compartió con alguien que no debía tenerlo. A los que ya están inscritos no les afecta.</p>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={async () => {
                try {
                  setCode(await store.resetInvite(session))
                  setMsg('Listo, link nuevo creado. El anterior ya no sirve.')
                } catch (e) {
                  setMsg((e as Error).message)
                }
                setConfirmReset(false)
              }}
              className={primaryButton}
            >
              Sí, crear link nuevo
            </button>
            <button type="button" onClick={() => setConfirmReset(false)} className={ghostButton}>
              Cancelar
            </button>
          </div>
        </div>
      ) : (
        <button type="button" onClick={() => setConfirmReset(true)} className="flex min-h-11 items-center gap-2 text-sm font-semibold text-muted hover:text-ink">
          <RefreshCw size={16} aria-hidden /> Crear un link nuevo
        </button>
      )}
    </div>
  )
}

function PlayersList({ snap, me, session }: { snap: Snapshot; me: Player | null; session: Session | null }) {
  const [confirming, setConfirming] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [editing, setEditing] = useState<string | null>(null)
  const [editValue, setEditValue] = useState<ProfileInput | null>(null)
  const [editPin2, setEditPin2] = useState('')
  const [editState, setEditState] = useState<SaveState>({ kind: 'idle' })
  const canManage = !!me?.isOrganizer && !!session

  const startEdit = (p: Player) => {
    setEditing(p.id)
    setEditValue({ name: p.name, color: p.color, startRank: p.startRank, startPct: p.startPct, newPin: null })
    setEditPin2('')
    setEditState({ kind: 'idle' })
    setError(null)
  }

  const changingPin = (editValue?.newPin ?? null) !== null && (editValue?.newPin ?? '') !== ''

  return (
    <div className="space-y-2">
      <p className="text-muted">
        {snap.players.length} de {MAX_PLAYERS} corredores.
      </p>
      <ul className="divide-y divide-ink/25 border-y border-ink">
        {snap.players.map((p) => {
          const count = snap.matches.filter((m) => m.playerId === p.id).length
          const isEditing = editing === p.id && editValue
          return (
            <li key={p.id} className="py-3">
              <div className="flex items-center gap-3">
                <Bib player={p} number={dorsal(snap.players, p.id)} size="sm" />
                <p className="min-w-0 flex-1">
                  <span className="font-sans text-xl font-extrabold uppercase">{p.name}</span>
                  {p.id === me?.id && <span className="text-muted"> (tú)</span>}
                  <span className="block text-sm text-muted">
                    {p.isOrganizer && (
                      <>
                        <Crown size={12} aria-hidden className="inline" /> Organizador ·{' '}
                      </>
                    )}
                    {count} {count === 1 ? 'partida' : 'partidas'}
                  </span>
                </p>
                {canManage && p.id !== me?.id && !isEditing && confirming !== p.id && (
                  <>
                    <button type="button" onClick={() => startEdit(p)} className={ghostButton}>
                      Editar
                    </button>
                    <button type="button" onClick={() => setConfirming(p.id)} className={ghostButton}>
                      Quitar
                    </button>
                  </>
                )}
              </div>
              {isEditing && editValue && (
                <form
                  onSubmit={(e) => {
                    e.preventDefault()
                    if (changingPin && !validPin(editValue.newPin!)) return setEditState({ kind: 'error', message: 'El PIN nuevo tiene que ser de 4 números.' })
                    if (changingPin && editValue.newPin !== editPin2) return setEditState({ kind: 'error', message: 'Los dos PIN nuevos no coinciden.' })
                    run(setEditState, async () => {
                      await store.adminUpdateProfile(session!, p.id, { ...editValue, newPin: changingPin ? editValue.newPin : null })
                      setEditing(null)
                      setEditValue(null)
                    })
                  }}
                  className="mt-3 space-y-4 border-t border-ink pt-3"
                >
                  <Field label="Nombre">
                    <input aria-label="Nombre" value={editValue.name} maxLength={16} onChange={(e) => setEditValue({ ...editValue, name: e.target.value })} className={inputClass} />
                  </Field>
                  <Field label="Color">
                    <ColorPicker value={editValue.color} taken={snap.players.filter((x) => x.id !== p.id).map((x) => x.color)} onChange={(color) => setEditValue({ ...editValue, color })} />
                  </Field>
                  <Field label="Rango de salida">
                    <RankPicker rankIndex={editValue.startRank} pct={editValue.startPct} onChange={(startRank, startPct) => setEditValue({ ...editValue, startRank, startPct })} />
                  </Field>
                  <Field label="Cambiar PIN" hint="Opcional" help="Déjalo vacío para seguir con el mismo.">
                    <div className="flex flex-wrap gap-3">
                      <PinInput label="PIN nuevo" value={editValue.newPin ?? ''} onChange={(newPin) => setEditValue({ ...editValue, newPin })} />
                      {changingPin && <PinInput label="Repite el PIN nuevo" value={editPin2} onChange={setEditPin2} />}
                    </div>
                  </Field>
                  <div className="flex flex-wrap items-center gap-3">
                    <button type="submit" disabled={editState.kind === 'saving'} className={primaryButton}>
                      {editState.kind === 'saving' ? 'Guardando…' : 'Guardar cambios'}
                    </button>
                    <button type="button" onClick={() => { setEditing(null); setEditValue(null) }} className={ghostButton}>
                      Cancelar
                    </button>
                    {editState.kind === 'error' && (
                      <span role="alert" className="text-sm text-down">{editState.message}</span>
                    )}
                    {editState.kind === 'saved' && (
                      <span className="font-sans font-bold tracking-wide text-up uppercase">Guardado</span>
                    )}
                  </div>
                </form>
              )}
              {confirming === p.id && (
                <div className="mt-3 space-y-3 border-t border-down/50 pt-3">
                  <p className="text-sm">
                    Se van a borrar {p.name} y sus {count} {count === 1 ? 'partida' : 'partidas'}. Sirve si olvidó su PIN: después puede volver a unirse con el link.
                  </p>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={async () => {
                        try {
                          await store.removePlayer(session!, p.id)
                        } catch (e) {
                          setError((e as Error).message)
                        }
                        setConfirming(null)
                      }}
                      className="min-h-11 bg-down px-4 font-sans font-extrabold tracking-wide text-paper uppercase"
                    >
                      Sí, quitar a {p.name}
                    </button>
                    <button type="button" onClick={() => setConfirming(null)} className={ghostButton}>
                      Cancelar
                    </button>
                  </div>
                </div>
              )}
            </li>
          )
        })}
      </ul>
      {error && (
        <p role="alert" className="text-sm text-down">
          {error}
        </p>
      )}
    </div>
  )
}

function RaceForm({ race, session, editable }: { race: Race; session: Session | null; editable: boolean }) {
  const [value, setValue] = useState(race)
  const [state, setState] = useState<SaveState>({ kind: 'idle' })
  const dirty = JSON.stringify(value) !== JSON.stringify(race)

  if (!editable) {
    return (
      <div className="space-y-1 text-muted">
        <p>Fin de temporada: {race.seasonEnd ? new Date(race.seasonEnd + 'T12:00').toLocaleDateString('es-MX', { day: 'numeric', month: 'long' }) : 'sin fecha'}.</p>
        <p>Se juegan: {race.stake || 'nada todavía'}.</p>
        <p className="text-sm">Solo el organizador puede cambiar las reglas.</p>
      </div>
    )
  }

  return (
    <form onSubmit={(e) => (e.preventDefault(), run(setState, () => store.saveRace(session!, value)))} className="space-y-5">
      <Field label="Fin de temporada" help="Para mostrar cuántos días de temporada quedan.">
        <input type="date" aria-label="Fin de temporada" value={value.seasonEnd ?? ''} onChange={(e) => setValue({ ...value, seasonEnd: e.target.value || null })} className={inputClass} />
      </Field>
      <Field label="Qué se juegan" hint="Opcional" help="Aparece en la pantalla de la carrera para que nadie se haga el que no sabe.">
        <input aria-label="Qué se juegan" value={value.stake} maxLength={80} placeholder="Ej.: el último paga el pase de batalla" onChange={(e) => setValue({ ...value, stake: e.target.value })} className={inputClass} />
      </Field>
      <p className="text-sm text-muted">Si se acaba la temporada y nadie llega a Unreal, gana el primer lugar de la tabla.</p>
      <SaveButton disabled={!dirty} state={state} />
    </form>
  )
}

export function SettingsView({
  snap,
  me,
  session,
  onEnter,
  onLogout,
  onSynced,
}: {
  snap: Snapshot
  me: Player | null
  session: Session | null
  onEnter: () => void
  onLogout: () => void
  onSynced: () => void
}) {
  return (
    <div className="space-y-14">
      <h1 className="rubric text-[3.2rem] leading-[0.88]">Ajustes</h1>

      {store.mode === 'local' && (
        <p className="border-y-2 border-cota py-3 text-[0.95rem] leading-snug">
          Modo local: todo se guarda solo en este navegador, así que tus amigos no lo van a ver. Conecta Supabase (checa el README) para jugar en línea.
        </p>
      )}

      {me && session ? (
        <section className="double-rule space-y-5">
          <h2 className={sectionTitle}>Tu perfil</h2>
          <ProfileForm key={JSON.stringify(me)} me={me} snap={snap} session={session} hasMatches={snap.matches.some((m) => m.playerId === me.id)} />
        </section>
      ) : null}

      {me && session ? (
        <section className="double-rule space-y-5">
          <h2 className={sectionTitle}>Rango automático</h2>
          <EpicForm key={me.epicName ?? ''} me={me} session={session} onSynced={onSynced} />
        </section>
      ) : (
        <section className="double-rule space-y-4">
          <h2 className={sectionTitle}>Solo estás viendo</h2>
          <p className="text-muted">Para registrar partidas, entra con tu nombre y tu PIN, o únete con el link de invitación.</p>
          <button type="button" onClick={onEnter} className={primaryButton}>
            Entrar
          </button>
        </section>
      )}

      <section className="double-rule space-y-5">
        <h2 className={sectionTitle}>Invitar amigos</h2>
        {me?.isOrganizer && session ? (
          <InviteBox session={session} />
        ) : (
          <p className="text-muted">El link de invitación lo tiene {snap.players.find((p) => p.isOrganizer)?.name ?? 'el organizador'}. Pídeselo para quien quiera unirse.</p>
        )}
      </section>

      <section className="double-rule space-y-5">
        <h2 className={sectionTitle}>Corredores</h2>
        <PlayersList snap={snap} me={me} session={session} />
      </section>

      <section className="double-rule space-y-5">
        <h2 className={sectionTitle}>Reglas de la carrera</h2>
        <RaceForm key={JSON.stringify(snap.race)} race={snap.race} session={session} editable={!!me?.isOrganizer} />
      </section>

      {me && (
        <section className="space-y-2">
          <button type="button" onClick={onLogout} className={ghostButton}>
            Cerrar sesión en este dispositivo
          </button>
          <p className="text-sm text-muted">Para volver a entrar vas a necesitar tu PIN.</p>
        </section>
      )}

      <p className="text-xs text-muted">Proyecto de fans. No afiliado con Epic Games.</p>
    </div>
  )
}
