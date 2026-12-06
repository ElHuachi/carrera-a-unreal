import { Flag } from 'lucide-react'
import { RANKS, rankLabel, UNREAL } from '../lib/ranks'
import { jersey } from '../lib/players'
import type { PlayerStats } from '../lib/stats'

// Los 7 niveles que hay que cruzar antes de Unreal. Cada uno ocupa el mismo ancho, así se lee de un vistazo en qué nivel va cada quien.
export const TIER_STYLE = [
  { name: 'Bronce', short: 'Bro', color: '#c4824c', divisions: 3 },
  { name: 'Plata', short: 'Pla', color: '#9fb0c4', divisions: 3 },
  { name: 'Oro', short: 'Oro', color: '#efb420', divisions: 3 },
  { name: 'Platino', short: 'Plt', color: '#35c2b4', divisions: 3 },
  { name: 'Diamante', short: 'Dia', color: '#4f7df0', divisions: 3 },
  { name: 'Élite', short: 'Éli', color: '#8a5cf6', divisions: 3 },
  { name: 'As', short: 'As', color: '#f0573a', divisions: 3 },
] as const

const FIRST_RANK = TIER_STYLE.reduce<number[]>((acc, _t, i) => [...acc, i === 0 ? 0 : acc[i - 1] + TIER_STYLE[i - 1].divisions], [])

const tierOf = (rankIndex: number) => FIRST_RANK.reduce((found, first, i) => (rankIndex >= first ? i : found), 0)

/** Posición en la pista (0–100 %) con niveles de igual ancho. */
export function trackPosition(rankIndex: number, pct: number): number {
  if (rankIndex >= UNREAL) return 100
  const tier = tierOf(rankIndex)
  const t = TIER_STYLE[tier]
  const within = ((rankIndex - FIRST_RANK[tier]) * 100 + pct) / (t.divisions * 100)
  return ((tier + within) / TIER_STYLE.length) * 100
}

export function tierColor(rankIndex: number): string {
  if (rankIndex >= UNREAL) return '#b04bff'
  return TIER_STYLE[tierOf(rankIndex)].color
}

function Track({ children, me }: { children?: React.ReactNode; me?: boolean }) {
  return (
    <div className={`relative h-9 overflow-hidden rounded-md bg-paper-3/60 ${me ? 'ring-2 ring-ink' : 'ring-1 ring-ink/15'}`}>
      <div aria-hidden className="absolute inset-0 grid grid-cols-7">
        {TIER_STYLE.map((t) => (
          <div key={t.name} className="relative border-r-2 border-paper last:border-r-0" style={{ background: `${t.color}26` }}>
            {Array.from({ length: t.divisions - 1 }, (_, d) => (
              <span key={d} className="absolute inset-y-2 w-px bg-ink/15" style={{ left: `${((d + 1) / t.divisions) * 100}%` }} />
            ))}
          </div>
        ))}
      </div>
      {children}
    </div>
  )
}

export function RankLadder({ ranking, meId }: { ranking: PlayerStats[]; meId: string | null }) {
  return (
    <div className="@container space-y-3">
      {/* Encabezado de niveles, alineado con las pistas */}
      <div aria-hidden className="grid grid-cols-7 gap-0 pl-0 font-sans text-[0.72rem] font-extrabold tracking-wide uppercase @md:text-[0.8rem]">
        {TIER_STYLE.map((t) => (
          <span key={t.name} className="flex items-center justify-center gap-1 truncate">
            <span className="size-2 shrink-0 rotate-45" style={{ background: t.color }} />
            <span className="hidden @lg:inline">{t.name}</span>
            <span className="@lg:hidden">{t.short}</span>
          </span>
        ))}
      </div>

      <ol className="space-y-3">
        {ranking.map((s) => {
          const j = jersey(s.player)
          const pos = trackPosition(s.standing.rankIndex, s.standing.pct)
          const isMe = s.player.id === meId
          const unreal = s.standing.rankIndex >= UNREAL
          return (
            <li key={s.player.id} className="space-y-1">
              <div className="flex items-baseline justify-between gap-3 font-sans leading-none">
                <span className="flex min-w-0 items-baseline gap-2">
                  <span className="font-display text-lg font-black text-muted">{s.waiting ? '–' : `${s.position}º`}</span>
                  <span className="truncate text-lg font-extrabold uppercase">{s.player.name}</span>
                  {isMe && <span className="text-sm font-bold text-muted uppercase">(tú)</span>}
                </span>
                <span className="shrink-0 text-[0.95rem] font-bold tracking-wide uppercase" style={{ color: unreal ? '#7c22d6' : undefined }}>
                  {unreal ? 'Unreal' : s.waiting ? <span className="text-muted">Sin jugar aún</span> : `${RANKS[s.standing.rankIndex].name} · ${s.standing.pct}%`}
                </span>
              </div>
              <Track me={isMe}>
                <div
                  className="absolute inset-y-0 left-0 transition-[width] duration-700 ease-out"
                  style={{
                    width: `${pos}%`,
                    background: `linear-gradient(90deg, ${j.hex}99, ${j.hex})`,
                  }}
                >
                  <span
                    aria-hidden
                    className="absolute top-1/2 right-0 grid size-7 translate-x-1/2 -translate-y-1/2 place-items-center rounded-full font-display text-sm font-black shadow-md ring-2 ring-ink"
                    style={{ background: j.hex, color: j.onHex }}
                  >
                    {s.player.name.trim()[0]?.toUpperCase()}
                  </span>
                </div>
                <span className="sr-only">{rankLabel(s.standing.rankIndex, s.standing.pct)}</span>
              </Track>
            </li>
          )
        })}
      </ol>

      <div className="flex items-center justify-between font-sans text-sm font-bold tracking-wide text-muted uppercase">
        <span>Salida: Bronce I</span>
        <span className="flex items-center gap-1.5 text-[#7c22d6]">
          <Flag size={15} strokeWidth={2.5} aria-hidden /> Meta: Unreal
        </span>
      </div>
    </div>
  )
}
