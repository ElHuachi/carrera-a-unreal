import { ArrowDown, ArrowUp, Trash2, Users } from 'lucide-react'
import { useState } from 'react'
import { describeDelta, rankAt, rankLabel, RANKS, score } from '../lib/ranks'
import { initial, jersey } from '../lib/players'
import type { Match, Player } from '../lib/types'

const capitalize = (s: string) => s[0].toUpperCase() + s.slice(1)

export function MatchRow({ match, player, delta, onDelete }: { match: Match; player: Player; delta: number; onDelete?: () => Promise<void> }) {
  const [confirming, setConfirming] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const j = jersey(player)
  const time = new Date(match.playedAt).toLocaleTimeString('es-MX', { hour: 'numeric', minute: '2-digit' })
  const placement = match.placement === 1 ? 'Victoria' : `${match.placement}º lugar`
  const prev = rankAt(score(match.rankIndex, match.pct) - delta).rankIndex
  const rankChange = prev === match.rankIndex ? null : prev < match.rankIndex ? 'up' : 'down'

  return (
    <li className="py-3">
      <div className="flex items-center gap-3">
        <span aria-hidden className="grid size-9 shrink-0 place-items-center rounded-full font-display text-base font-extrabold" style={{ background: j.hex, color: j.onHex }}>
          {initial(player.name)}
        </span>
        <div className="min-w-0 flex-1">
          <p className="flex flex-wrap items-center gap-x-2 font-display text-lg leading-tight font-bold">
            <span style={match.placement === 1 ? { color: j.hex } : undefined}>{placement}</span>
            <span className="text-muted">·</span>
            <span>
              {match.kills} {match.kills === 1 ? 'eliminación' : 'eliminaciones'}
            </span>
            {match.togetherGroup && (
              <span className="flex items-center gap-1 text-sm font-semibold text-muted">
                <Users size={14} aria-hidden /> en equipo
              </span>
            )}
          </p>
          <p className={`flex gap-1 text-sm font-semibold ${delta > 0 ? 'text-up' : delta < 0 ? 'text-down' : 'text-muted'}`}>
            {delta > 0 ? <ArrowUp size={14} aria-hidden className="mt-0.5 shrink-0" /> : delta < 0 ? <ArrowDown size={14} aria-hidden className="mt-0.5 shrink-0" /> : null}
            <span>
              {capitalize(describeDelta(delta))}
              {rankChange && `: ${rankChange === 'up' ? 'asciende' : 'desciende'} de ${RANKS[prev].name} a ${RANKS[match.rankIndex].name}`}
            </span>
          </p>
          <p className="truncate text-sm text-muted">
            {player.name} · {rankLabel(match.rankIndex, match.pct)} · {time}
            {match.note && ` · ${match.note}`}
          </p>
        </div>
        {onDelete && !confirming && (
          <button type="button" aria-label="Borrar partida" onClick={() => setConfirming(true)} className="grid size-11 shrink-0 place-items-center rounded-lg text-muted transition-colors hover:bg-ink-2 hover:text-fg">
            <Trash2 size={18} />
          </button>
        )}
      </div>
      {onDelete && confirming && (
        <div className="mt-2 flex flex-wrap items-center gap-2 pl-12">
          <span className="text-sm text-muted">¿Borrar esta partida? No se puede deshacer.</span>
          <button
            type="button"
            disabled={busy}
            onClick={async () => {
              setBusy(true)
              setError(null)
              try {
                await onDelete()
              } catch (err) {
                setError((err as Error).message)
              } finally {
                setBusy(false)
                setConfirming(false)
              }
            }}
            className="min-h-11 rounded-lg bg-down px-3 text-sm font-semibold text-ink"
          >
            Sí, borrar
          </button>
          <button type="button" onClick={() => setConfirming(false)} className="min-h-11 rounded-lg px-3 text-sm text-muted ring-1 ring-line hover:text-fg">
            Cancelar
          </button>
        </div>
      )}
      {error && (
        <p role="alert" className="mt-1 pl-12 text-sm text-down">
          {error}
        </p>
      )}
    </li>
  )
}
