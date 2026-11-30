import { useState } from 'react'
import { Chip, Field, inputClass, RankPicker, Stepper } from '../components/controls'
import { Marked } from '../components/Bib'
import { describeDelta, formatDelta, rankLabel, score, UNREAL, type Standing } from '../lib/ranks'
import { jersey } from '../lib/players'
import type { NewMatch, Player, Snapshot } from '../lib/types'

const QUICK_PLACEMENTS = [
  { label: 'Victoria', value: 1 },
  { label: 'Top 5', value: 5 },
  { label: 'Top 10', value: 10 },
  { label: 'Top 25', value: 25 },
]

// En Zero Build las escuadras son de 4: tú + 3 compañeros como máximo.
const MAX_TEAMMATES = 3

interface Entry {
  kills: number
  rankIndex: number
  pct: number
}

function RankAfter({ step, name, entry, before, onChange }: { step?: number; name: string; entry: Entry; before: Standing; onChange: (e: Entry) => void }) {
  const delta = score(entry.rankIndex, entry.pct) - before.score
  return (
    <Field
      step={step}
      label="¿Cómo quedó el rango?"
      help={`Checa la barra de rango al terminar la partida y pon el rango y el % que marca. Antes de la partida, ${name} estaba en ${rankLabel(before.rankIndex, before.pct)}.`}
    >
      <RankPicker rankIndex={entry.rankIndex} pct={entry.pct} onChange={(rankIndex, pct) => onChange({ ...entry, rankIndex, pct: rankIndex >= UNREAL ? 0 : pct })} />
      <p aria-live="polite" className={`font-display text-[1.6rem] leading-none font-extrabold uppercase ${delta > 0 ? 'text-up' : delta < 0 ? 'text-down' : 'text-muted'}`}>
        {delta === 0 ? 'Sin cambios contra antes' : `${formatDelta(delta)} contra antes`}
      </p>
    </Field>
  )
}

export function LogView({
  snap,
  standings,
  me,
  onSave,
  onCancel,
}: {
  snap: Snapshot
  standings: Map<string, Standing>
  me: Player
  onSave: (matches: NewMatch[], delta: number) => Promise<void>
  onCancel: () => void
}) {
  const others = snap.players.filter((p) => p.id !== me.id)
  const fresh = (id: string): Entry => ({ kills: 0, rankIndex: standings.get(id)!.rankIndex, pct: standings.get(id)!.pct })

  const [placement, setPlacement] = useState(10)
  const [teammates, setTeammates] = useState<string[]>([])
  const [entries, setEntries] = useState<Record<string, Entry>>(() => Object.fromEntries(snap.players.map((p) => [p.id, fresh(p.id)])))
  const [note, setNote] = useState('')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const together = teammates.length > 0
  const team = [me, ...others.filter((p) => teammates.includes(p.id))]
  const setEntry = (id: string, e: Entry) => setEntries((prev) => ({ ...prev, [id]: e }))
  const deltaOf = (id: string) => score(entries[id].rankIndex, entries[id].pct) - standings.get(id)!.score

  const toggleMate = (id: string) =>
    setTeammates((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : prev.length >= MAX_TEAMMATES ? prev : [...prev, id]))

  const summary = (p: Player) => {
    const e = entries[p.id]
    const kills = `${e.kills} ${e.kills === 1 ? 'eliminación' : 'eliminaciones'}`
    const rank = rankLabel(e.rankIndex, e.pct)
    const d = deltaOf(p.id)
    if (p.id === me.id) {
      const place = placement === 1 ? 'Ganas la partida' : `Quedas en ${placement}º lugar`
      const result = d === 0 ? `te quedas en ${rank}` : `${d > 0 ? 'subes' : 'bajas'} ${describeDelta(d).replace(/^(sube|baja) /, '')}: pasas a ${rank}`
      return `${place} con ${kills} y ${result}.`
    }
    const place = placement === 1 ? 'gana la partida' : `queda en ${placement}º lugar`
    const result = d === 0 ? `se queda en ${rank}` : `${describeDelta(d)}: pasa a ${rank}`
    return `${p.name} ${place} con ${kills} y ${result}.`
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    setSaving(true)
    setError(null)
    const playedAt = new Date().toISOString()
    const group = together ? crypto.randomUUID() : null
    const matches: NewMatch[] = team.map((p) => ({
      playerId: p.id,
      playedAt,
      placement,
      kills: entries[p.id].kills,
      rankIndex: entries[p.id].rankIndex,
      pct: entries[p.id].pct,
      togetherGroup: group,
      note: note.trim(),
    }))
    try {
      await onSave(matches, deltaOf(me.id))
    } catch (err) {
      setError(`No se guardó la partida: ${(err as Error).message}`)
      setSaving(false)
    }
  }

  const myColor = jersey(me)

  return (
    <form onSubmit={submit} className="space-y-10 pb-28">
      <div className="space-y-2">
        <h1 className="rubric text-[3.2rem] leading-[0.88]">Registrar partida</h1>
        <p className="text-muted">Hazlo justo al terminar. Son 3 preguntas y casi todo ya viene lleno con lo último que registraste.</p>
      </div>

      <Field step={1} label={together ? '¿En qué lugar quedaron?' : '¿En qué lugar quedaste?'} help="Toca un atajo o ajusta el número exacto con − y +.">
        <div className="grid grid-cols-4 gap-1.5">
          {QUICK_PLACEMENTS.map((q) => (
            <Chip key={q.value} active={placement === q.value} onClick={() => setPlacement(q.value)}>
              {q.label}
            </Chip>
          ))}
        </div>
        <Stepper label="lugar" value={placement} min={1} max={100} onChange={setPlacement} />
      </Field>

      <Field step={2} label="¿Cuántas eliminaciones hiciste?">
        <Stepper label="tus eliminaciones" value={entries[me.id].kills} min={0} max={99} onChange={(kills) => setEntry(me.id, { ...entries[me.id], kills })} />
      </Field>

      <RankAfter step={3} name="tu rango" entry={entries[me.id]} before={standings.get(me.id)!} onChange={(e) => setEntry(me.id, e)} />

      {others.length > 0 && (
        <Field
          label="¿Jugaste con alguien de la carrera?"
          hint="Opcional"
          help={`Marca a tus compañeros de dúo o escuadra y registra también su partida, así ellos no tienen que hacerlo. Máximo ${MAX_TEAMMATES}.`}
        >
          <div className="flex flex-wrap gap-2">
            {others.map((p) => (
              <Chip key={p.id} active={teammates.includes(p.id)} onClick={() => toggleMate(p.id)} color={jersey(p)}>
                {p.name}
              </Chip>
            ))}
          </div>
        </Field>
      )}

      {team.slice(1).map((p) => (
        <div key={p.id} className="double-rule space-y-8">
          <p className="rubric text-[2.2rem]">
            Ahora, <Marked player={p}>{p.name}</Marked>
          </p>
          <Field label={`¿Cuántas eliminaciones hizo ${p.name}?`}>
            <Stepper label={`eliminaciones de ${p.name}`} value={entries[p.id].kills} min={0} max={99} onChange={(kills) => setEntry(p.id, { ...entries[p.id], kills })} />
          </Field>
          <RankAfter name={p.name} entry={entries[p.id]} before={standings.get(p.id)!} onChange={(e) => setEntry(p.id, e)} />
        </div>
      ))}

      <Field label="Nota" hint="Opcional" help="Algo para recordar esta partida.">
        <input
          value={note}
          onChange={(e) => setNote(e.target.value)}
          maxLength={120}
          aria-label="Nota"
          placeholder="Ej.: la tormenta me agarró lejos"
          className={inputClass}
        />
      </Field>

      <section aria-labelledby="summary" className="space-y-2 bg-[#fbf8f0] p-4 ring-2 ring-ink">
        <h2 id="summary" className="rubric text-[1.4rem] text-cota">
          Vas a guardar
        </h2>
        {team.map((p) => (
          <p key={p.id}>{summary(p)}</p>
        ))}
      </section>

      {error && (
        <p role="alert" className="border-y-2 border-down py-2.5 font-sans text-lg font-bold text-down">
          {error}
        </p>
      )}

      <div className="fixed inset-x-0 bottom-0 z-10 border-t-[3px] border-ink bg-paper/95 px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] backdrop-blur-sm">
        <div className="mx-auto flex max-w-2xl gap-3">
          <button type="button" onClick={onCancel} className="min-h-14 px-4 font-sans text-lg font-extrabold tracking-wide uppercase ring-1 ring-ink/50 hover:bg-paper-2">
            Cancelar
          </button>
          <button
            type="submit"
            disabled={saving}
            className="min-h-14 flex-1 font-display text-[1.6rem] font-black text-ink uppercase ring-2 ring-ink transition-[opacity,transform] active:translate-y-px disabled:opacity-60"
            style={{ background: myColor.hex }}
          >
            {saving ? 'Guardando…' : together ? `Guardar ${team.length} partidas` : 'Guardar partida'}
          </button>
        </div>
      </div>
    </form>
  )
}
