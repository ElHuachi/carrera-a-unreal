import { Check, ChevronDown, Crown, Flame, RefreshCw } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Bib, Marked } from '../components/Bib'
import { Countdown } from '../components/Countdown'
import { primaryButton } from '../components/controls'
import { RankLadder } from '../components/RankLadder'
import { MatchRow } from '../components/MatchRow'
import { describeDelta, formatDistance, rankLabel, RANKS, sortByDate, UNREAL } from '../lib/ranks'
import { byId, dorsal, jersey } from '../lib/players'
import type { Season } from '../lib/season'
import type { Stats } from '../lib/stats'
import { MAX_PLAYERS, type Match, type Player, type Snapshot } from '../lib/types'
import type { ReactNode } from 'react'

function daysLeft(seasonEnd: string | null): number | null {
  if (!seasonEnd) return null
  const ms = new Date(seasonEnd + 'T23:59:59').getTime() - Date.now()
  return Math.max(0, Math.ceil(ms / 86_400_000))
}

const Name = ({ p }: { p: Player }) => <Marked player={p}>{p.name}</Marked>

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
    <section aria-labelledby="first-steps" className="double-rule space-y-5">
      <h2 id="first-steps" className="rubric text-[2rem]">
        Antes de la salida
      </h2>
      <ol className="space-y-5">
        {steps.map((s, i) => (
          <li key={s.title} className="flex gap-3.5">
            <span
              aria-hidden
              className={`grid size-8 shrink-0 place-items-center font-display text-xl font-black ${
                s.done ? 'bg-up text-paper' : i === next ? 'bg-cota text-paper' : 'text-muted ring-1 ring-ink/40'
              }`}
            >
              {s.done ? <Check size={18} strokeWidth={3} /> : i + 1}
            </span>
            <div className="min-w-0 space-y-1.5">
              <p className={`font-sans text-xl leading-tight font-extrabold uppercase ${s.done ? 'text-muted line-through' : ''}`}>
                {s.title}
                {s.done && <span className="sr-only"> (hecho)</span>}
              </p>
              {!s.done && <p className="max-w-prose leading-snug text-muted">{s.text}</p>}
              {i === next && s.action && (
                <button type="button" onClick={s.action.onClick} className={`mt-2 ${primaryButton}`}>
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

// Quién tiene la barra conectada a Fortnite y cuándo se revisó por última vez.
function SyncNote({ snap, me, syncedAt, onSettings }: { snap: Snapshot; me: Player | null; syncedAt: number | null; onSettings: () => void }) {
  const linked = snap.players.filter((p) => p.epicName)
  const [, setNow] = useState(0)
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 30_000)
    return () => clearInterval(id)
  }, [])
  const mins = syncedAt === null ? null : Math.floor((Date.now() - syncedAt) / 60_000)
  const ago = mins === null ? 'revisando…' : mins < 1 ? 'revisado hace un momento' : `revisado hace ${mins} min`

  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 rounded-lg bg-paper-2 px-3 py-2.5 font-sans text-[0.9rem] font-bold tracking-wide uppercase">
      <RefreshCw size={16} strokeWidth={2.5} aria-hidden className={`shrink-0 text-cota ${syncedAt === null && linked.length ? 'animate-spin' : ''}`} />
      {linked.length ? (
        <span>
          Se actualiza solo con Fortnite: {linked.map((p) => p.name).join(', ')} · <span className="text-muted">{ago}</span>
        </span>
      ) : (
        <span className="text-muted">Ninguna barra está conectada a Fortnite todavía.</span>
      )}
      {me && !me.epicName && (
        <button type="button" onClick={onSettings} className="ml-auto text-cota underline underline-offset-4 hover:text-ink">
          Conectar la mía
        </button>
      )}
    </div>
  )
}

function HowItWorks({ open }: { open: boolean }) {
  return (
    <details open={open} className="group border-t-[3px] border-b border-ink">
      <summary className="rubric flex min-h-14 cursor-pointer list-none items-center justify-between gap-3 py-3 text-[1.75rem]">
        Reglamento de la carrera
        <ChevronDown size={24} strokeWidth={2.5} aria-hidden className="transition-transform group-open:rotate-180" />
      </summary>
      <div className="max-w-prose space-y-5 pb-6 leading-relaxed text-ink/85">
        <p>
          <strong className="mb-1 block font-sans text-[1.08em] font-extrabold tracking-wide text-ink uppercase">La carrera es la escalera de Ranked.</strong> Se sale de Bronce I y la meta es Unreal. Son 22 escalones: Bronce, Plata, Oro,
          Platino, Diamante, Élite y Unreal, cada uno con tres divisiones (I, II y III), y al final Unreal.
        </p>
        <p>
          <strong className="mb-1 block font-sans text-[1.08em] font-extrabold tracking-wide text-ink uppercase">Un subrango es una división completa</strong> Por ejemplo de Oro I a Oro II. Dentro de cada una, la barra va de 0% a 100%. Por eso
          “1 subrango y 40%” significa que hace falta llenar una barra entera y otro 40%.
        </p>
        <p>
          <strong className="mb-1 block font-sans text-[1.08em] font-extrabold tracking-wide text-ink uppercase">Después de cada partida</strong> Si pusiste tu usuario de Epic en Ajustes, tu barra se actualiza sola con el rango que dice
          Fortnite. Si no, cada quien registra su partida desde su celular (si juegan en equipo, uno puede registrarla por todos). La web calcula sola
          cuánto subió o bajó cada uno.
        </p>
        <p>
          <strong className="mb-1 block font-sans text-[1.08em] font-extrabold tracking-wide text-ink uppercase">Gana el primero que llegue a Unreal.</strong> Si se acaba la temporada y nadie llega, gana el primer lugar de la tabla.
        </p>
      </div>
    </details>
  )
}

export function RaceView({
  snap,
  stats,
  me,
  season,
  syncedAt,
  onLog,
  onInvite,
  onEnter,
  onSync,
  onEditMatch,
}: {
  snap: Snapshot
  stats: Stats
  me: Player | null
  season: Season | null
  syncedAt: number | null
  onLog: () => void
  onInvite: () => void
  onEnter: () => void
  onSync: () => Promise<void>
  onEditMatch: (id: string, kills: number, placement: number | null) => Promise<void>
}) {
  const { ranking } = stats
  const leader = ranking[0]
  // El segundo lugar es el siguiente que ya jugó esta temporada (los que no han jugado no cuentan como rivales todavía).
  const second = ranking.slice(1).find((s) => !s.waiting)
  const tiedTop = ranking.filter((s) => s.position === 1)
  const winner = ranking.find((s) => s.standing.rankIndex >= UNREAL)
  const milestonePlayers = ranking.filter((s) => s.standing.rankIndex >= 12 && s.standing.rankIndex < UNREAL)
  // Solo cuentan las partidas de la temporada actual: al cambiar de temporada, la carrera vuelve a empezar.
  const started = stats.seasonMatches.length > 0
  const newSeason = !started && snap.matches.length > 0 && !!season
  const mine = me ? stats.byPlayer.get(me.id) : undefined
  const left = daysLeft(snap.race.seasonEnd)
  const [feedLimit, setFeedLimit] = useState(10)
  const sortedMatches = sortByDate(snap.matches).reverse()
  const recent = sortedMatches.slice(0, feedLimit)
  const teammatesOf = (m: Match) => m.togetherGroup
    ? snap.matches
        .filter((x) => x.togetherGroup === m.togetherGroup && x.id !== m.id)
        .map((x) => byId(snap.players, x.playerId)?.name)
        .filter((n): n is string => !!n)
    : []

  let headline
  let explain = ''
  if (winner) {
    headline = (
      <>
        <Name p={winner.player} /> llegó a Unreal. ¡Ganó la carrera!
      </>
    )
    explain = 'Se acabó la carrera. Pueden seguir registrando partidas si quieren.'
  } else if (newSeason) {
    headline = <>Arrancó la temporada {season!.name.replace(/^C\d+T\d+:\s*/, '')}</>
    explain = 'Fortnite reinició el Ranked, así que la carrera vuelve a empezar: todos salen de Bronce I. En cuanto alguien juegue su primera partida de Ranked, su barra empieza a subir. Las partidas de la temporada pasada siguen en el historial.'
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
  if (started && mine && !winner && mine.waiting) {
    mineLine = 'Todavía no juegas Ranked esta temporada: tu barra empieza a subir con tu primera partida.'
  } else if (started && mine && !winner) {
    mineLine =
      mine.position === 1
        ? tiedTop.length > 1
          ? 'Vas empatado en primer lugar.'
          : `Vas en primer lugar. ${second ? `${second.player.name} está a ${formatDistance(second.behindLeader)}.` : ''}`
        : `Vas en ${mine.position}º lugar, a ${formatDistance(mine.behindLeader)} de ${leader.player.name}.`
  }

  const seasonLines: ReactNode[] = []
  if (season) seasonLines.push(`Temporada ${season.name} · desde el ${new Date(season.start).toLocaleDateString('es-MX', { day: 'numeric', month: 'short' }).replace('.', '')}`)
  if (left !== null) {
    if (left === 0) seasonLines.push('Hoy es el último día de la temporada.')
    else seasonLines.push(<>Quedan <Countdown seasonEnd={snap.race.seasonEnd} /> de temporada.</>)
  }
  if (snap.race.stake) seasonLines.push(`Se juegan: ${snap.race.stake}.`)

  const num = (p: Player) => dorsal(snap.players, p.id)
  const gapLabel = (points: number) => `+${formatDistance(points).replace(/ subrangos?/, ' sub')}`

  return (
    <div className="space-y-12">
      <section className="space-y-4">
        <h1 className="rubric text-[3.1rem] leading-[0.88] text-balance sm:text-[4.6rem]">{headline}</h1>
        <p className="max-w-prose text-[1.15rem] leading-snug">{explain}</p>
        {mineLine && <p className="font-sans text-xl font-extrabold tracking-wide uppercase">{mineLine}</p>}
        {seasonLines.length > 0 && (
          <p className="flex flex-wrap gap-x-4 gap-y-1 border-t border-ink/40 pt-2 font-sans text-[0.95rem] font-bold tracking-wide text-muted uppercase">
            {seasonLines.map((line, i) => (
              <span key={i}>{line}</span>
            ))}
          </p>
        )}
      </section>

      {!started && !newSeason && <FirstSteps snap={snap} me={me} onLog={onLog} onInvite={onInvite} onEnter={onEnter} />}

      {milestonePlayers.length > 0 && !winner && (
        <section className="double-rule space-y-2 bg-cota/10 p-4">
          <h2 className="rubric text-[1.5rem]">Hito</h2>
          <p className="max-w-prose leading-snug">
            {milestonePlayers.map((s) => s.player.name).join(', ')}{' '}
            {milestonePlayers.length === 1 ? 'ha llegado' : 'han llegado'} a{' '}
            <strong className="font-sans font-extrabold uppercase">{RANKS[milestonePlayers[0].standing.rankIndex].tier}</strong>
            {milestonePlayers.length > 1 ? 's' : ''}. ¡Sigue la carrera!
          </p>
        </section>
      )}

      <figure className="double-rule space-y-4">
        <div className="flex items-baseline justify-between gap-3">
          <h2 className="rubric text-[1.75rem]">La subida a Unreal</h2>
          <span className="font-sans text-sm font-bold tracking-wide text-muted uppercase">{ranking.length} jugadores</span>
        </div>
        <RankLadder ranking={ranking} meId={me?.id ?? null} />
        <figcaption className="max-w-prose text-[0.95rem] leading-snug text-muted italic">
          Cada barra es un jugador y avanza de izquierda a derecha por los niveles. Quien llegue primero al final, a Unreal, gana.
        </figcaption>
        <SyncNote snap={snap} me={me} syncedAt={syncedAt} onSettings={onInvite} />
      </figure>

      <section aria-labelledby="ranking" className="double-rule space-y-1">
        <div className="flex items-baseline justify-between gap-3 pb-2">
          <h2 id="ranking" className="rubric text-[1.75rem]">
            Clasificación general
          </h2>
          <span className="font-sans text-sm font-bold tracking-wide text-muted uppercase">Diferencia</span>
        </div>
        <ol className="divide-y divide-ink/25 border-y border-ink">
          {ranking.map((s, i) => {
            const prevPlayer = i > 0 ? ranking[i - 1] : null
            const gapToNext = prevPlayer ? prevPlayer.standing.score - s.standing.score : 0
            const j = jersey(s.player)
            const rank = RANKS[s.standing.rankIndex]
            const isMe = s.player.id === me?.id
            const lead = s.position === 1 && started && tiedTop.length === 1
            return (
              <li key={s.player.id} className={`flex gap-3 py-4 ${isMe ? 'bg-paper-2 shadow-[-12px_0_0_0_var(--color-paper-2),12px_0_0_0_var(--color-paper-2)]' : ''}`}>
                <span className="w-7 shrink-0 pt-0.5 text-right font-display text-[2.1rem] leading-none font-black" aria-label={s.waiting ? 'Sin lugar todavía' : `Lugar ${s.position}`}>
                  {s.waiting ? '–' : s.position}
                </span>
                <Bib player={s.player} number={num(s.player)} ring={isMe} pulse={s.todayDelta > 0} />
                <div className="min-w-0 flex-1 space-y-2">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="flex flex-wrap items-center gap-x-2 font-sans text-[1.35rem] leading-none font-extrabold uppercase">
                        {s.player.name}
                        {isMe && <span className="text-sm font-bold tracking-wide text-muted">(tú)</span>}
                        {s.player.isOrganizer && <Crown size={14} strokeWidth={2.5} aria-label="organizador" className="text-muted" />}
                      </p>
                      <p className="mt-1 font-sans text-base leading-none font-bold tracking-wide text-ink/80 uppercase">
                        {s.waiting ? (
                          <span className="text-muted">Sin jugar esta temporada</span>
                        ) : (
                          <>
                            {rank.name}
                            {s.standing.rankIndex < UNREAL && <span className="text-muted"> · {s.standing.pct}%</span>}
                          </>
                        )}
                      </p>
                    </div>
                    <p className={`shrink-0 text-right font-display text-[1.4rem] leading-none font-extrabold uppercase ${lead ? 'text-cota' : ''}`}>
                      {s.waiting ? <span className="text-muted">—</span> : lead ? 'Líder' : s.behindLeader > 0 ? gapLabel(s.behindLeader) : started ? 'Empate' : '—'}
                    </p>
                  </div>
                  {s.standing.rankIndex < UNREAL && (
                    <div
                      className="h-2 bg-[#fbf8f0] ring-1 ring-ink/60"
                      role="progressbar"
                      aria-valuenow={s.standing.pct}
                      aria-valuemin={0}
                      aria-valuemax={100}
                      aria-label={`Barra de ${rank.name} de ${s.player.name}`}
                    >
                      <div className="h-full border-r border-ink/60 transition-[width] duration-700 ease-out" style={{ width: `${s.standing.pct}%`, background: j.hex }} />
                    </div>
                  )}
                  <p className="text-[0.95rem] leading-snug text-muted">
                    {s.today === 0 ? (
                      'Hoy no ha jugado.'
                    ) : (
                      <>
                        Hoy {s.today} {s.today === 1 ? 'partida' : 'partidas'},{' '}
                        <span className={`font-semibold ${s.todayDelta > 0 ? 'text-up' : s.todayDelta < 0 ? 'text-down' : ''}`}>{describeDelta(s.todayDelta)}</span>.
                      </>
                    )}
                    {s.streak >= 2 && (
                      <span className="ml-2 inline-flex items-center gap-1 font-sans font-bold tracking-wide text-ink uppercase">
                        <Flame size={14} strokeWidth={2.5} aria-hidden className="text-cota" /> {s.streak} seguidas subiendo
                      </span>
                    )}
                    {prevPlayer && gapToNext > 0 && !s.waiting && (
                      <span className="ml-2 font-sans font-bold tracking-wide text-ink uppercase">
                        · a {formatDistance(gapToNext)} de {prevPlayer.player.name}
                      </span>
                    )}
                  </p>
                </div>
              </li>
            )
          })}
        </ol>
      </section>

        {started && (
          <section className="double-rule space-y-1">
            <div className="flex items-baseline justify-between gap-3 pb-1">
              <h2 className="rubric text-[1.75rem]">Feed de partidas</h2>
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={onSync}
                  aria-label="Actualizar rango y partidas desde Fortnite"
                  className="flex min-h-11 items-center gap-1.5 px-2 font-sans text-sm font-extrabold tracking-wide text-ink uppercase hover:bg-paper-2"
                >
                  <RefreshCw size={16} strokeWidth={2.5} aria-hidden /> Actualizar
                </button>
                <span className="font-sans text-sm font-bold tracking-wide text-muted uppercase">{recent.length} de {snap.matches.length}</span>
              </div>
            </div>
            <ul className="divide-y divide-ink/25">
              {recent.map((m) => {
                const p = byId(snap.players, m.playerId)
                return p ? <MatchRow key={m.id} match={m} player={p} number={num(p)} delta={stats.deltas.get(m.id) ?? 0} teammates={teammatesOf(m)} onEdit={me && (m.playerId === me.id || me.isOrganizer) ? (kills, placement) => onEditMatch(m.id, kills, placement) : undefined} /> : null
              })}
            </ul>
            {snap.matches.length > 10 && (
              <button
                type="button"
                onClick={() => setFeedLimit((n) => (n <= 10 ? 30 : 10))}
                className="mt-3 w-full py-3 font-sans font-extrabold tracking-wide text-ink uppercase ring-1 ring-ink/50 hover:bg-paper-2"
              >
                {feedLimit <= 10 ? `Historial · ver 20 más` : 'Ver solo las últimas 10'}
              </button>
            )}
          </section>
        )}

      <HowItWorks open={!started} />
    </div>
  )
}
