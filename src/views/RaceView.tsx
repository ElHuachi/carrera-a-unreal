import { Check, ChevronDown, Crown, Flame } from 'lucide-react'
import { RaceProfile } from '../components/RaceProfile'
import { MatchRow } from '../components/MatchRow'
import { describeDelta, formatDistance, rankLabel, RANKS, sortByDate, UNREAL } from '../lib/ranks'
import { byId, initial, jersey } from '../lib/players'
import type { Stats } from '../lib/stats'
import { MAX_PLAYERS, type Player, type Snapshot } from '../lib/types'

function daysLeft(seasonEnd: string | null): number | null {
  if (!seasonEnd) return null
  const ms = new Date(seasonEnd + 'T23:59:59').getTime() - Date.now()
  return Math.max(0, Math.ceil(ms / 86_400_000))
}

const Name = ({ p }: { p: Player }) => <span style={{ color: jersey(p).hex }}>{p.name}</span>

// Primeros pasos: se ven hasta que alguien registra la primera partida.
function FirstSteps({ snap, me, onLog, onInvite, onEnter }: { snap: Snapshot; me: Player | null; onLog: () => void; onInvite: () => void; onEnter: () => void }) {
  const organizer = snap.players.find((p) => p.isOrganizer)
  const steps = [
    {
      title: 'Invita a tus amigos',
      text: me?.isOrganizer
        ? `En Ajustes tienes el link de invitación. Mándalo por WhatsApp o Discord: cada quien pone su nombre, su color y un PIN. Pueden ser hasta ${MAX_PLAYERS}.`
        : `${organizer?.name ?? 'El organizador'} tiene el link de invitación. Pídeselo para quien falte.`,
      done: snap.players.length >= 2,
      action: me?.isOrganizer ? { label: 'Invitar amigos', onClick: onInvite } : null,
    },
    {
      title: 'Registren la primera partida',
      text: 'Al terminar cada partida, anota en qué lugar quedaste, tus eliminaciones y cómo quedó tu barra de rango.',
      done: false,
      action: me ? { label: 'Registrar partida', onClick: onLog } : { label: 'Entrar para registrar', onClick: onEnter },
    },
  ]
  const next = steps.findIndex((s) => !s.done)

  return (
    <section aria-labelledby="first-steps" className="space-y-4 rounded-2xl bg-ink-2 p-5 ring-1 ring-line">
      <h2 id="first-steps" className="font-display text-2xl font-bold uppercase">
        Primeros pasos
      </h2>
      <ol className="space-y-4">
        {steps.map((s, i) => (
          <li key={s.title} className="flex gap-3">
            <span
              aria-hidden
              className={`grid size-8 shrink-0 place-items-center rounded-full font-display text-lg font-bold ${
                s.done ? 'bg-up text-ink' : i === next ? 'bg-fg text-ink' : 'text-muted ring-1 ring-line'
              }`}
            >
              {s.done ? <Check size={18} /> : i + 1}
            </span>
            <div className="min-w-0 space-y-1.5">
              <p className={`font-semibold ${s.done ? 'text-muted line-through' : ''}`}>
                {s.title}
                {s.done && <span className="sr-only"> (hecho)</span>}
              </p>
              {!s.done && <p className="text-sm text-muted">{s.text}</p>}
              {i === next && s.action && (
                <button type="button" onClick={s.action.onClick} className="mt-1 min-h-11 rounded-xl bg-fg px-4 font-display text-lg font-bold text-ink uppercase">
                  {s.action.label}
                </button>
              )}
            </div>
          </li>
        ))}
      </ol>
    </section>
  )
}

function HowItWorks({ open }: { open: boolean }) {
  return (
    <details open={open} className="group rounded-2xl bg-ink-2 ring-1 ring-line">
      <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-3 px-5 py-3 font-display text-xl font-bold uppercase">
        Cómo funciona la carrera
        <ChevronDown size={20} aria-hidden className="transition-transform group-open:rotate-180" />
      </summary>
      <div className="space-y-3 px-5 pb-5 text-muted">
        <p>
          <strong className="text-fg">La montaña es la escalera de rangos.</strong> Abajo está Bronce I y en la cima, Unreal. Cada tramo es un rango, y los últimos
          (Diamante, Élite, Campeón) son más empinados porque cuesta más subirlos.
        </p>
        <p>
          <strong className="text-fg">Un subrango es una división completa</strong>, por ejemplo de Oro I a Oro II. Dentro de cada una, la barra va de 0% a 100%. Por eso
          “1 subrango y 40%” significa que hace falta llenar una barra entera y otro 40%.
        </p>
        <p>
          <strong className="text-fg">Después de cada partida</strong>, cada quien registra la suya desde su celular. Si juegan en equipo, uno puede registrarla por todos. La
          web calcula sola cuánto subió o bajó cada uno.
        </p>
        <p>
          <strong className="text-fg">Gana el primero que llegue a Unreal.</strong> Si se acaba la temporada y nadie llega, gana el primer lugar de la tabla.
        </p>
      </div>
    </details>
  )
}

export function RaceView({
  snap,
  stats,
  me,
  onLog,
  onInvite,
  onEnter,
}: {
  snap: Snapshot
  stats: Stats
  me: Player | null
  onLog: () => void
  onInvite: () => void
  onEnter: () => void
}) {
  const { ranking } = stats
  const leader = ranking[0]
  const second = ranking[1]
  const tiedTop = ranking.filter((s) => s.position === 1)
  const winner = ranking.find((s) => s.standing.rankIndex >= UNREAL)
  const started = snap.matches.length > 0
  const mine = me ? stats.byPlayer.get(me.id) : undefined
  const left = daysLeft(snap.race.seasonEnd)
  const recent = sortByDate(snap.matches).reverse().slice(0, 5)

  let headline
  let explain = ''
  if (winner) {
    headline = (
      <>
        <Name p={winner.player} /> llegó a Unreal. ¡Ganó la carrera!
      </>
    )
    explain = 'Se acabó la carrera. Pueden seguir registrando partidas si quieren.'
  } else if (!started || !leader) {
    headline = <>La carrera todavía no arranca</>
    explain = `Hay ${snap.players.length} de ${MAX_PLAYERS} corredores inscritos. En cuanto alguien registre una partida, la subida empieza a dibujarse en la montaña.`
  } else if (tiedTop.length > 1) {
    headline = <>Empate en primer lugar</>
    explain = `${tiedTop.map((s) => s.player.name).join(' y ')} están en ${rankLabel(leader.standing.rankIndex, leader.standing.pct)}. La próxima partida desempata.`
  } else {
    headline = (
      <>
        <Name p={leader.player} /> lidera la carrera
      </>
    )
    explain = `Está en ${rankLabel(leader.standing.rankIndex, leader.standing.pct)}${
      second ? ` y le lleva ${formatDistance(second.behindLeader)} de ventaja a ${second.player.name}, que va en segundo lugar` : ''
    }.`
  }

  let mineLine: string | null = null
  if (started && mine && !winner) {
    mineLine =
      mine.position === 1
        ? tiedTop.length > 1
          ? 'Vas empatado en primer lugar.'
          : `Vas en primer lugar. ${second ? `${second.player.name} está a ${formatDistance(second.behindLeader)}.` : ''}`
        : `Vas en ${mine.position}º lugar, a ${formatDistance(mine.behindLeader)} de ${leader.player.name}.`
  }

  const season = [
    left !== null && (left === 0 ? 'Hoy es el último día de la temporada.' : `Quedan ${left} días de temporada.`),
    snap.race.stake && `Se juegan: ${snap.race.stake}.`,
  ].filter(Boolean)

  return (
    <div className="space-y-8">
      <section className="space-y-3">
        <h1 className="font-display text-[2.6rem] leading-[0.95] font-extrabold text-balance uppercase sm:text-6xl">{headline}</h1>
        <p className="max-w-prose text-fg/85">{explain}</p>
        {mineLine && <p className="font-semibold">{mineLine}</p>}
        {season.length > 0 && <p className="text-sm text-muted">{season.join(' ')}</p>}
      </section>

      {!started && <FirstSteps snap={snap} me={me} onLog={onLog} onInvite={onInvite} onEnter={onEnter} />}

      <figure className="space-y-3">
        <div className="-mx-2 sm:mx-0">
          <RaceProfile ranking={ranking} meId={me?.id ?? null} />
        </div>
        <figcaption className="text-sm text-muted">
          La montaña son los rangos, de Bronce (abajo a la izquierda) a Unreal (la cima). Cada círculo es un corredor con su inicial
          {me ? '; el tuyo lleva un aro blanco y la línea de tu color es lo que te falta para alcanzar al líder.' : '.'}
        </figcaption>
      </figure>

      <section aria-labelledby="ranking" className="space-y-3">
        <h2 id="ranking" className="font-display text-2xl font-bold uppercase">
          Tabla de posiciones
        </h2>
        <ol className="divide-y divide-line border-y border-line">
          {ranking.map((s) => {
            const j = jersey(s.player)
            const rank = RANKS[s.standing.rankIndex]
            const isMe = s.player.id === me?.id
            return (
              <li key={s.player.id} className={`flex gap-3 py-4 ${isMe ? '-mx-3 rounded-xl bg-ink-2 px-3' : ''}`}>
                <span className="w-7 shrink-0 pt-1 text-right font-display text-2xl font-extrabold text-muted" aria-label={`Lugar ${s.position}`}>
                  {s.position}
                </span>
                <span aria-hidden className="mt-1 grid size-8 shrink-0 place-items-center rounded-full font-display font-extrabold" style={{ background: j.hex, color: j.onHex }}>
                  {initial(s.player.name)}
                </span>
                <div className="min-w-0 flex-1 space-y-1.5">
                  <div className="flex flex-wrap items-baseline justify-between gap-x-3">
                    <p className="flex items-center gap-1.5 font-semibold">
                      {s.player.name}
                      {isMe && <span className="text-sm font-normal text-muted">(tú)</span>}
                      {s.player.isOrganizer && <Crown size={14} aria-label="organizador" className="text-muted" />}
                    </p>
                    <p className="font-display text-xl leading-none font-extrabold uppercase">
                      {rank.name}
                      {s.standing.rankIndex < UNREAL && <span className="text-muted"> · {s.standing.pct}%</span>}
                    </p>
                  </div>
                  {s.standing.rankIndex < UNREAL && (
                    <div className="h-1.5 overflow-hidden rounded-full bg-ink-3" role="progressbar" aria-valuenow={s.standing.pct} aria-valuemin={0} aria-valuemax={100} aria-label={`Barra de ${rank.name} de ${s.player.name}`}>
                      <div className="h-full rounded-full transition-[width] duration-700 ease-out" style={{ width: `${s.standing.pct}%`, background: j.hex }} />
                    </div>
                  )}
                  <p className="text-sm text-muted">
                    {s.position === 1 && started ? 'Va en primer lugar' : s.behindLeader > 0 ? `A ${formatDistance(s.behindLeader)} del líder` : 'Empatado con el líder'}
                    {' · '}
                    {s.today === 0 ? (
                      'hoy no ha jugado'
                    ) : (
                      <>
                        hoy {s.today} {s.today === 1 ? 'partida' : 'partidas'},{' '}
                        <span className={s.todayDelta > 0 ? 'text-up' : s.todayDelta < 0 ? 'text-down' : ''}>{describeDelta(s.todayDelta)}</span>
                      </>
                    )}
                  </p>
                  {s.streak >= 2 && (
                    <p className="flex items-center gap-1.5 text-sm">
                      <Flame size={14} aria-hidden style={{ color: j.hex }} /> {s.streak} partidas seguidas subiendo
                    </p>
                  )}
                </div>
              </li>
            )
          })}
        </ol>
      </section>

      {started && (
        <section className="space-y-2">
          <h2 className="font-display text-2xl font-bold uppercase">Últimas partidas</h2>
          <ul className="divide-y divide-line">
            {recent.map((m) => {
              const p = byId(snap.players, m.playerId)
              return p ? <MatchRow key={m.id} match={m} player={p} delta={stats.deltas.get(m.id) ?? 0} /> : null
            })}
          </ul>
        </section>
      )}

      <HowItWorks open={!started} />
    </div>
  )
}
