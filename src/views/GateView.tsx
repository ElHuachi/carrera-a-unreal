import { ArrowLeft, Eye } from 'lucide-react'
import { useState } from 'react'
import { Chip, ColorPicker, Field, ghostButton, inputClass, PinInput, primaryButton, RankPicker } from '../components/controls'
import { COLOR_IDS, jersey, validPin } from '../lib/players'
import { store } from '../lib/store'
import { MAX_PLAYERS, type ColorId, type Session, type Snapshot } from '../lib/types'

function ErrorMsg({ error }: { error: string | null }) {
  if (!error) return null
  return (
    <p role="alert" className="border-y-2 border-down py-2.5 font-sans text-lg font-bold text-down">
      {error}
    </p>
  )
}

// Formulario para unirse (o crear la carrera si eres el primero).
function JoinForm({ snap, inviteCode, onSession }: { snap: Snapshot; inviteCode: string | null; onSession: (s: Session) => void }) {
  const first = snap.players.length === 0
  const taken = snap.players.map((p) => p.color)
  const [code, setCode] = useState(inviteCode ?? '')
  const [name, setName] = useState('')
  const [color, setColor] = useState<ColorId>(COLOR_IDS.find((c) => !taken.includes(c)) ?? 'amarillo')
  const [rank, setRank] = useState({ rankIndex: 0, pct: 0 })
  const [pin, setPin] = useState('')
  const [pin2, setPin2] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  if (!first && snap.players.length >= MAX_PLAYERS) {
    return <p className="text-muted">La carrera ya tiene {MAX_PLAYERS} corredores, que es el máximo. Puedes entrar a verla.</p>
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    setError(null)
    if (!first && !code.trim()) return setError('Falta el código de invitación. Pídele el link al organizador.')
    if (!name.trim()) return setError('Escribe tu nombre.')
    if (!validPin(pin)) return setError('El PIN tiene que ser de 4 números.')
    if (pin !== pin2) return setError('Los dos PIN no coinciden. Escríbelo otra vez.')
    setBusy(true)
    try {
      onSession(
        await store.join({
          inviteCode: first ? null : code.trim(),
          name,
          color,
          pin,
          startRank: rank.rankIndex,
          startPct: rank.pct,
        }),
      )
    } catch (err) {
      setError((err as Error).message)
      setBusy(false)
    }
  }

  return (
    <form onSubmit={submit} className="space-y-8">
      {!first && !inviteCode && (
        <Field label="Código de invitación" help="Viene en el link que te pasó el organizador. Si abres ese link, se llena solo.">
          <input aria-label="Código de invitación" value={code} onChange={(e) => setCode(e.target.value)} autoComplete="off" className={inputClass} />
        </Field>
      )}

      <Field label="Tu nombre" help="Como te van a ver los demás. Usa el que quieras (máximo 16 letras).">
        <input aria-label="Tu nombre" value={name} onChange={(e) => setName(e.target.value)} maxLength={16} autoComplete="nickname" className={inputClass} />
      </Field>

      <Field label="Tu color" help="Va a ser el color de tu corredor en la montaña. Los que ya están ocupados aparecen apagados.">
        <ColorPicker value={color} taken={taken} onChange={setColor} />
      </Field>

      <Field label="Tu rango actual" help="Checa tu rango de Ranked Zero Build en Fortnite y pon el nivel, la división y el % de la barra. Es tu punto de salida.">
        <RankPicker rankIndex={rank.rankIndex} pct={rank.pct} onChange={(rankIndex, pct) => setRank({ rankIndex, pct })} />
      </Field>

      <Field label="Elige un PIN de 4 números" help="Lo vas a usar para entrar desde otro celular o compu. No uses el NIP de tu tarjeta ni el de tu celular.">
        <div className="flex flex-wrap gap-3">
          <PinInput label="PIN" value={pin} onChange={setPin} />
          <PinInput label="Repite el PIN" value={pin2} onChange={setPin2} />
        </div>
      </Field>

      <ErrorMsg error={error} />

      <button
        type="submit"
        disabled={busy}
        className="min-h-14 w-full font-display text-[1.6rem] font-black text-ink uppercase ring-2 ring-ink transition-transform active:translate-y-px disabled:opacity-60"
        style={{ background: jersey({ color }).hex }}
      >
        {busy ? 'Un momento…' : first ? 'Crear la carrera' : 'Unirme a la carrera'}
      </button>
    </form>
  )
}

function LoginForm({ snap, onSession }: { snap: Snapshot; onSession: (s: Session) => void }) {
  const [playerId, setPlayerId] = useState<string | null>(null)
  const [pin, setPin] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const player = snap.players.find((p) => p.id === playerId)

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    if (!playerId) return setError('Toca tu nombre primero.')
    if (!validPin(pin)) return setError('El PIN tiene 4 números.')
    setBusy(true)
    setError(null)
    try {
      onSession(await store.login(playerId, pin))
    } catch (err) {
      setError((err as Error).message)
      setPin('')
      setBusy(false)
    }
  }

  return (
    <form onSubmit={submit} className="space-y-8">
      <Field label="¿Quién eres?">
        <div className="flex flex-wrap gap-2">
          {snap.players.map((p) => (
            <Chip key={p.id} active={playerId === p.id} onClick={() => setPlayerId(p.id)} color={jersey(p)}>
              {p.name}
            </Chip>
          ))}
        </div>
      </Field>
      {player && (
        <Field label="Tu PIN" help={`El de 4 números que eligió ${player.name} al unirse.`}>
          <PinInput label="PIN" value={pin} onChange={setPin} autoFocus />
        </Field>
      )}
      <ErrorMsg error={error} />
      <button type="submit" disabled={busy || !player} className={`w-full min-h-14 text-[1.6rem] ${primaryButton}`}>
        {busy ? 'Comprobando…' : 'Entrar'}
      </button>
      <p className="text-sm text-muted">¿Olvidaste tu PIN? Pídele al organizador que te quite de la carrera y vuelve a unirte (vas a perder tus partidas).</p>
    </form>
  )
}

export function GateView({
  snap,
  inviteCode,
  onSession,
  onWatch,
  onBack,
}: {
  snap: Snapshot
  inviteCode: string | null
  onSession: (s: Session) => void
  onWatch: () => void
  onBack?: () => void
}) {
  const first = snap.players.length === 0
  const [tab, setTab] = useState<'login' | 'join'>(inviteCode || first ? 'join' : 'login')
  const organizer = snap.players.find((p) => p.isOrganizer)

  return (
    <div className="mx-auto max-w-xl px-4 pt-[max(2.5rem,env(safe-area-inset-top))] pb-14">
      <div className="mb-6 space-y-3">
        {onBack && (
          <button
            type="button"
            onClick={onBack}
            className="-ml-1 inline-flex min-h-10 items-center gap-1.5 rounded-md px-2 font-sans text-sm font-extrabold tracking-wide text-white/90 uppercase hover:bg-white/12"
          >
            <ArrowLeft size={16} strokeWidth={2.75} aria-hidden /> Inicio
          </button>
        )}
        <h1 className="on-art font-display text-[4.8rem] leading-[0.8] font-black tracking-[-0.01em] uppercase italic sm:text-[6.4rem]">
          Carrera
          <br />a <span className="text-gold">Unreal</span>
        </h1>
        <p className="border-t-2 border-white/40 pt-2 font-sans text-[0.85rem] font-bold tracking-[0.1em] text-white/85 uppercase [text-shadow:0_1px_2px_rgb(5_10_46/0.6)]">
          Ranked Zero Build · de 2 a 6 jugadores
        </p>
      </div>
      <main className="panel space-y-10 px-4 pt-7 pb-10 sm:px-8">
        <div className="space-y-4">
          <p className="max-w-prose text-[1.15rem] leading-snug">
            {first
              ? 'Todavía no hay carrera. Créala tú: vas a ser el organizador y podrás invitar a tus amigos con un link.'
              : inviteCode
                ? `${organizer?.name ?? 'Un amigo'} te invitó a la carrera. Hay ${snap.players.length} de ${MAX_PLAYERS} corredores inscritos.`
                : `Hay ${snap.players.length} de ${MAX_PLAYERS} corredores inscritos. Entra con tu nombre y tu PIN.`}
          </p>
        </div>

        {!first && (
          <div role="tablist" className="grid grid-cols-2 ring-2 ring-ink">
            {(
              [
                ['login', 'Ya estoy inscrito'],
                ['join', 'Soy nuevo'],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={tab === id}
                onClick={() => setTab(id)}
                className={`min-h-12 font-sans text-lg font-extrabold tracking-wide uppercase transition-colors ${tab === id ? 'bg-ink text-paper' : 'text-ink hover:bg-paper-2'}`}
              >
                {label}
              </button>
            ))}
          </div>
        )}

        {tab === 'login' && !first ? <LoginForm snap={snap} onSession={onSession} /> : <JoinForm snap={snap} inviteCode={inviteCode} onSession={onSession} />}

        {!first && (
          <button type="button" onClick={onWatch} className={ghostButton}>
            <Eye size={18} aria-hidden /> Solo quiero ver la carrera
          </button>
        )}
      </main>
      <p className="mt-6 px-2 text-center font-sans text-xs font-bold tracking-wide text-white/75 uppercase [text-shadow:0_1px_2px_rgb(5_10_46/0.8)]">
        Proyecto de fans, sin relación con Epic Games. Fortnite e imágenes del juego © Epic Games.
      </p>
    </div>
  )
}
