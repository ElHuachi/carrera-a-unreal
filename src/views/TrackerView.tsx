import { useState } from 'react'
import { primaryButton, inputClass } from '../components/controls'

interface FNStats {
  account: { name: string; id: string }
  battlePass: { level: number; progress: number }
  stats: {
    all: {
      overall: {
        score: number
        wins: number
        top3: number
        top5: number
        top10: number
        kills: number
        deaths: number
        kd: number
        matches: number
        winRate: number
        minutesPlayed: number
        scorePerMatch: number
        killsPerMatch: number
      }
    }
  }
}

export function TrackerView() {
  const [username, setUsername] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [data, setData] = useState<FNStats | null>(null)

  const key = import.meta.env.VITE_FORTNITE_API_KEY as string | undefined

  async function search(e: React.FormEvent) {
    e.preventDefault()
    if (!username.trim()) return
    if (!key) {
      setError('Falta configurar VITE_FORTNITE_API_KEY.')
      return
    }
    setLoading(true)
    setError(null)
    setData(null)
    try {
      const res = await fetch(`https://fortnite-api.com/v2/stats/br/v2?name=${encodeURIComponent(username.trim())}&accountType=epic`, {
        headers: { Authorization: key },
      })
      const json = await res.json()
      if (json.status !== 200) throw new Error(json.error || 'No se encontró el jugador.')
      setData(json.data as FNStats)
    } catch (err) {
      setError((err as Error).message)
    } finally {
      setLoading(false)
    }
  }

  const o = data?.stats?.all?.overall

  return (
    <div className="space-y-8">
      <section className="space-y-3">
        <h1 className="rubric text-[3rem] leading-[0.9]">Tracker</h1>
        <p className="max-w-prose text-muted">
          Consulta las estadísticas de Battle Royale de cualquier jugador de Fortnite por su nombre de usuario.
        </p>
      </section>

      <form onSubmit={search} className="flex flex-wrap items-end gap-3">
        <div className="min-w-0 flex-1">
          <label className="mb-1 block font-sans text-sm font-bold tracking-wide text-muted uppercase">Username de Fortnite</label>
          <input
            aria-label="Username de Fortnite"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            placeholder="Ej.: Ninja"
            className={inputClass}
          />
        </div>
        <button type="submit" disabled={loading} className={primaryButton}>
          {loading ? 'Buscando…' : 'Buscar'}
        </button>
      </form>

      {error && (
        <p role="alert" className="rounded-xl bg-down/15 px-4 py-3 text-down">
          {error}
        </p>
      )}

      {data && o && (
        <section className="double-rule space-y-4">
          <div className="flex flex-wrap items-baseline justify-between gap-3">
            <h2 className="rubric text-[2rem]">{data.account.name}</h2>
            <span className="font-sans text-sm font-bold tracking-wide text-muted uppercase">Nivel {data.battlePass.level}</span>
          </div>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            {[
              { label: 'Partidas', value: o.matches.toLocaleString('es-MX') },
              { label: 'Victorias', value: o.wins.toLocaleString('es-MX') },
              { label: 'Win rate', value: `${o.winRate.toFixed(1)}%` },
              { label: 'Eliminaciones', value: o.kills.toLocaleString('es-MX') },
              { label: 'K/D', value: o.kd.toFixed(2) },
              { label: 'Top 10', value: o.top10.toLocaleString('es-MX') },
              { label: 'Puntuación', value: o.score.toLocaleString('es-MX') },
              { label: 'Minutos jugados', value: o.minutesPlayed.toLocaleString('es-MX') },
              { label: 'Kills por partida', value: o.killsPerMatch.toFixed(2) },
            ].map((s) => (
              <div key={s.label} className="border border-ink/40 bg-paper-2 p-3">
                <p className="font-sans text-[0.85rem] font-bold tracking-wide text-muted uppercase">{s.label}</p>
                <p className="font-display text-[1.6rem] leading-none font-black">{s.value}</p>
              </div>
            ))}
          </div>
          <p className="text-sm text-muted italic">
            Datos de Battle Royale (no Ranked). Fuente: fortnite-api.com.
          </p>
        </section>
      )}
    </div>
  )
}
