import { useState } from 'react'
import { Chip } from '../components/controls'
import { MatchRow } from '../components/MatchRow'
import { sortByDate } from '../lib/ranks'
import { byId, dorsal, jersey } from '../lib/players'
import type { Player, Snapshot } from '../lib/types'

// 'all', 'team' o el id de un corredor.
type Filter = string

export function HistoryView({ snap, deltas, me, onDelete }: { snap: Snapshot; deltas: Map<string, number>; me: Player | null; onDelete: (id: string) => Promise<void> }) {
  const [filter, setFilter] = useState<Filter>('all')

  const visible = sortByDate(snap.matches)
    .reverse()
    .filter((m) => (filter === 'all' ? true : filter === 'team' ? m.togetherGroup : m.playerId === filter))

  const days = new Map<string, typeof visible>()
  for (const m of visible) {
    const day = new Date(m.playedAt).toLocaleDateString('es-MX', { weekday: 'long', day: 'numeric', month: 'long' })
    days.set(day, [...(days.get(day) ?? []), m])
  }

  return (
    <div className="space-y-7">
      <div className="space-y-2">
        <h1 className="rubric text-[3.2rem] leading-[0.88]">Historial</h1>
        <p className="text-muted">Todas las partidas de la carrera. Solo puedes borrar las que registraste tú.</p>
      </div>
      <div className="-mx-4 flex gap-1.5 overflow-x-auto px-4 pb-1">
        <Chip active={filter === 'all'} onClick={() => setFilter('all')}>
          Todas ({snap.matches.length})
        </Chip>
        {me && (
          <Chip active={filter === me.id} onClick={() => setFilter(me.id)} color={jersey(me)}>
            Mías
          </Chip>
        )}
        {snap.players
          .filter((p) => p.id !== me?.id)
          .map((p) => (
            <Chip key={p.id} active={filter === p.id} onClick={() => setFilter(p.id)} color={jersey(p)}>
              {p.name}
            </Chip>
          ))}
        <Chip active={filter === 'team'} onClick={() => setFilter('team')}>
          En equipo
        </Chip>
      </div>

      {visible.length === 0 ? (
        <p className="text-muted">{snap.matches.length === 0 ? 'Aún no hay partidas registradas.' : 'No hay partidas con este filtro.'}</p>
      ) : (
        [...days].map(([day, matches]) => (
          <section key={day}>
            <h2 className="double-rule rubric text-[1.4rem] first-letter:uppercase">{day}</h2>
            <ul className="divide-y divide-ink/25">
              {matches.map((m) => {
                const p = byId(snap.players, m.playerId)
                if (!p) return null
                return <MatchRow key={m.id} match={m} player={p} number={dorsal(snap.players, p.id)} delta={deltas.get(m.id) ?? 0} onDelete={me && m.createdBy === me.id ? () => onDelete(m.id) : undefined} />
              })}
            </ul>
          </section>
        ))
      )}
    </div>
  )
}
