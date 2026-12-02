import { ArrowDown, ArrowUp, ChevronDown, Pencil, RefreshCw, Trash2, Users } from 'lucide-react'
import { useState } from 'react'
import { formatDelta, rankAt, rankLabel, RANKS, score } from '../lib/ranks'
import { SYNC_NOTE } from '../lib/epic'
import type { Match, Player } from '../lib/types'
import { Bib } from './Bib'

export function MatchRow({ match, player, number, delta, teammates = [], onEdit, onDelete }: { match: Match; player: Player; number: number; delta: number; teammates?: string[]; onEdit?: (kills: number, placement: number | null) => Promise<void>; onDelete?: () => Promise<void> }) {
  const [confirming, setConfirming] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [expanded, setExpanded] = useState(false)
  const [editing, setEditing] = useState(false)
  const [editKills, setEditKills] = useState(match.kills)
  const [editPlacement, setEditPlacement] = useState(match.placement ?? 1)
  const [editBusy, setEditBusy] = useState(false)
  const [editError, setEditError] = useState<string | null>(null)
  const time = new Date(match.playedAt).toLocaleTimeString('es-MX', { hour: 'numeric', minute: '2-digit' })
  const synced = match.placement === null
  const win = match.placement === 1
  const prev = rankAt(score(match.rankIndex, match.pct) - delta).rankIndex
  const rankChange = prev === match.rankIndex ? null : prev < match.rankIndex ? 'up' : 'down'
  const tone = delta > 0 ? 'text-up' : delta < 0 ? 'text-down' : 'text-muted'

  return (
    <li className="py-3.5">
      <div className="flex items-start gap-3">
        <Bib player={player} number={number} size="sm" />
        <div className="min-w-0 flex-1">
          <p className="flex flex-wrap items-baseline gap-x-2 font-sans text-[1.2rem] leading-tight font-extrabold uppercase">
            {synced ? (
              <span className="inline-flex items-center gap-1.5">
                <RefreshCw size={16} strokeWidth={2.75} aria-hidden className="self-center text-cota" /> Rango de Fortnite
              </span>
            ) : (
              <>
                <span className={win ? 'text-cota' : undefined}>{win ? 'Victoria' : `${match.placement}º lugar`}</span>
                <span className="text-muted">·</span>
                <span>
                  {synced ? (
                    <span className="text-muted">— elims.</span>
                  ) : (
                    <>
                      {match.kills} {match.kills === 1 ? 'elim.' : 'elims.'}
                    </>
                  )}
                </span>
              </>
            )}
            {match.togetherGroup && (
              <span className="inline-flex items-center gap-1 self-center text-sm font-bold tracking-wide text-muted">
                <Users size={14} strokeWidth={2.5} aria-hidden /> en equipo
              </span>
            )}
          </p>
          <p className="mt-0.5 truncate text-[0.95rem] text-muted">
            {player.name} · {rankLabel(match.rankIndex, match.pct)} · {time}
            {match.note && match.note !== SYNC_NOTE && <span className="italic"> · “{match.note}”</span>}
            {synced && <span> · se actualizó solo</span>}
          </p>
          {rankChange && (
            <p className={`mt-0.5 font-sans text-sm font-bold tracking-wide uppercase ${tone}`}>
              {rankChange === 'up' ? 'Asciende' : 'Desciende'} de {RANKS[prev].name} a {RANKS[match.rankIndex].name}
            </p>
          )}
        </div>
        <p className={`flex shrink-0 items-center gap-0.5 pt-0.5 font-display text-[1.35rem] leading-none font-extrabold ${tone}`}>
          {delta > 0 ? <ArrowUp size={16} strokeWidth={3} aria-hidden /> : delta < 0 ? <ArrowDown size={16} strokeWidth={3} aria-hidden /> : null}
          <span>{formatDelta(delta).replace(/ subrangos?/, ' sub').replace(/^[+−]/, '')}</span>
          <span className="sr-only">{delta > 0 ? ' de subida' : delta < 0 ? ' de bajada' : ''}</span>
        </p>
        <button type="button" aria-label={expanded ? 'Ocultar detalles' : 'Ver detalles'} aria-expanded={expanded} onClick={() => setExpanded((v) => !v)} className="-my-1.5 grid size-11 shrink-0 place-items-center text-muted transition-colors hover:bg-paper-2 hover:text-ink">
          <ChevronDown size={18} strokeWidth={2.5} className={`transition-transform duration-200 ${expanded ? 'rotate-180' : ''}`} />
        </button>
        {onEdit && !editing && (
          <button type="button" aria-label="Editar partida" onClick={() => { setEditKills(match.kills); setEditPlacement(match.placement ?? 1); setEditError(null); setEditing(true) }} className="-my-1.5 grid size-11 shrink-0 place-items-center text-muted transition-colors hover:bg-paper-2 hover:text-ink">
            <Pencil size={17} strokeWidth={2.5} />
          </button>
        )}
        {onDelete && !confirming && (
          <button type="button" aria-label="Borrar partida" onClick={() => setConfirming(true)} className="-my-1.5 grid size-11 shrink-0 place-items-center text-muted transition-colors hover:bg-paper-2 hover:text-down">
            <Trash2 size={18} />
          </button>
        )}
      </div>
      {expanded && (
        <div className="mt-3 ml-12 space-y-1 border-t border-ink pt-3 text-[0.95rem]">
          <p><strong className="font-sans font-extrabold uppercase">Lugar:</strong> {synced ? 'Sin registrar (rango sincronizado)' : win ? 'Victoria' : `${match.placement}º lugar`}</p>
          <p><strong className="font-sans font-extrabold uppercase">Eliminaciones:</strong> {synced ? '— (la sincronización de rango no incluye eliminaciones)' : match.kills}</p>
          <p>
            <strong className="font-sans font-extrabold uppercase">Cómo jugó:</strong>{' '}
            {match.togetherGroup ? `En equipo con ${teammates.length > 0 ? teammates.join(', ') : 'otros corredores'}` : 'Solo'}
          </p>
          <p><strong className="font-sans font-extrabold uppercase">Rango:</strong> {rankLabel(match.rankIndex, match.pct)}</p>
          {match.note && <p><strong className="font-sans font-extrabold uppercase">Nota:</strong> {match.note}</p>}
        </div>
      )}
      {editing && onEdit && (
        <form
          onSubmit={async (e) => {
            e.preventDefault()
            setEditBusy(true)
            setEditError(null)
            try {
              await onEdit(editKills, editPlacement)
              setEditing(false)
            } catch (err) {
              setEditError((err as Error).message)
            } finally {
              setEditBusy(false)
            }
          }}
          className="mt-3 ml-12 flex flex-wrap items-end gap-3 border-t border-ink pt-3"
        >
          <label className="flex flex-col gap-1 font-sans text-sm font-bold tracking-wide uppercase">
            Eliminaciones
            <input type="number" min={0} max={99} value={editKills} onChange={(e) => setEditKills(Number(e.target.value))} className="w-24 rounded-xl bg-paper-2 px-3 py-2 ring-1 ring-ink/50" />
          </label>
          <label className="flex flex-col gap-1 font-sans text-sm font-bold tracking-wide uppercase">
            Lugar
            <input type="number" min={1} max={100} value={editPlacement} onChange={(e) => setEditPlacement(Number(e.target.value))} className="w-24 rounded-xl bg-paper-2 px-3 py-2 ring-1 ring-ink/50" />
          </label>
          <button type="submit" disabled={editBusy} className="min-h-11 bg-ink px-4 font-sans font-extrabold tracking-wide text-paper uppercase disabled:opacity-50">
            {editBusy ? 'Guardando…' : 'Guardar'}
          </button>
          <button type="button" onClick={() => setEditing(false)} className="min-h-11 px-4 font-sans font-bold tracking-wide uppercase ring-1 ring-ink/50">
            Cancelar
          </button>
          {editError && <p role="alert" className="w-full text-sm text-down">{editError}</p>}
        </form>
      )}
      {onDelete && confirming && (
        <div className="mt-3 ml-12 flex flex-wrap items-center gap-2 border-t border-down/50 pt-2">
          <span className="w-full text-[0.95rem]">¿Borrar esta partida? No se puede deshacer.</span>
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
            className="min-h-11 bg-down px-4 font-sans font-extrabold tracking-wide text-paper uppercase disabled:opacity-50"
          >
            Sí, borrar
          </button>
          <button type="button" onClick={() => setConfirming(false)} className="min-h-11 px-4 font-sans font-bold tracking-wide uppercase ring-1 ring-ink/50 hover:bg-paper-2">
            Cancelar
          </button>
        </div>
      )}
      {error && (
        <p role="alert" className="mt-1 ml-12 text-sm text-down">
          {error}
        </p>
      )}
    </li>
  )
}
