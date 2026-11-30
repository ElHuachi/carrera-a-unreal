import { MAX_SCORE, rankLabel, UNREAL } from '../lib/ranks'
import { initial, jersey } from '../lib/players'
import type { PlayerStats } from '../lib/stats'

const W = 360
const H = 200
const PAD = 16
const TOP = 40
const BOTTOM = H - 30

// Desnivel y longitud de cada tramo (escalón i → i+1). Los puertos finales son más duros y más largos.
const CLIMB = [4, 4, 5, 5, 5, 6, 6, 6, 8, 8, 8, 11, 11, 12, 16, 20, 26]
const LENGTH = [1, 1, 1, 1, 1, 1, 1, 1, 1.2, 1.2, 1.2, 1.5, 1.5, 1.5, 2, 2.5, 3]

const totalLength = LENGTH.reduce((a, b) => a + b, 0)
const totalClimb = CLIMB.reduce((a, b) => a + b, 0)

const xs = [PAD]
const ys = [BOTTOM]
for (let i = 0; i < CLIMB.length; i++) {
  xs.push(xs[i] + (LENGTH[i] / totalLength) * (W - PAD * 2))
  ys.push(ys[i] - (CLIMB[i] / totalClimb) * (BOTTOM - TOP))
}

const TIER_SPANS: { label: string; from: number; to: number }[] = [
  { label: 'Bronce', from: 0, to: 3 },
  { label: 'Plata', from: 3, to: 6 },
  { label: 'Oro', from: 6, to: 9 },
  { label: 'Platino', from: 9, to: 12 },
  { label: 'Diamante', from: 12, to: 15 },
  { label: 'Élite', from: 15, to: 16 },
  { label: 'Campeón', from: 16, to: 17 },
]

function point(score: number): [number, number] {
  const s = Math.max(0, Math.min(MAX_SCORE, score))
  const i = Math.min(UNREAL - 1, Math.floor(s / 100))
  const t = (s - i * 100) / 100
  return [xs[i] + (xs[i + 1] - xs[i]) * t, ys[i] + (ys[i + 1] - ys[i]) * t]
}

function segmentFill(climb: number): string {
  // Más empinado → más claro, como los perfiles de etapa.
  const t = (climb - 4) / 22
  return `hsl(216 42% ${20 + t * 22}%)`
}

const LABEL_H = 18

/**
 * ranking: clasificación (el primero es el líder). meId: el corredor de este dispositivo.
 * Todos salen como círculos con su inicial; solo el líder y tú llevan el nombre encima, para que no se amontonen.
 */
export function RaceProfile({ ranking, meId }: { ranking: PlayerStats[]; meId: string | null }) {
  const leader = ranking[0]
  const me = ranking.find((s) => s.player.id === meId)
  const [sx, sy] = [xs[UNREAL], ys[UNREAL]]

  const labeled = [leader, me].filter((s, i, arr): s is PlayerStats => !!s && arr.findIndex((x) => x?.player.id === s.player.id) === i)
  // Si las dos etiquetas se pisarían, la segunda sube un piso.
  const labels: { s: PlayerStats; x: number; y: number; lx: number; ly: number; w: number }[] = []
  for (const s of labeled) {
    const [x, y] = point(s.standing.score)
    const w = Math.max(28, s.player.name.length * 6.4 + 12)
    const lx = Math.max(PAD + w / 2, Math.min(W - PAD - w / 2, x))
    let ly = y - 26
    const prev = labels[labels.length - 1]
    if (prev && Math.abs(lx - prev.lx) < (w + prev.w) / 2 + 4 && Math.abs(ly - prev.ly) < LABEL_H + 4) ly = prev.ly - LABEL_H - 4
    labels.push({ s, x, y, lx, ly, w })
  }

  const gap: string[] = []
  if (me && leader && me.player.id !== leader.player.id && me.behindLeader > 0) {
    for (let s = me.standing.score; s < leader.standing.score; s += 5) gap.push(point(s).join(','))
    gap.push(point(leader.standing.score).join(','))
  }

  const summary = ranking.map((s) => `${s.position}º ${s.player.name}: ${rankLabel(s.standing.rankIndex, s.standing.pct)}`).join('; ')
  // Dibujamos de último a primero para que el líder quede encima; tú, encima de todos.
  const drawOrder = [...ranking].reverse().sort((a, b) => Number(a.player.id === meId) - Number(b.player.id === meId))

  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="block h-auto w-full" role="img" aria-label={`Perfil de la subida a Unreal. ${summary}`}>
      {CLIMB.map((c, i) => (
        <polygon key={i} points={`${xs[i]},${BOTTOM} ${xs[i]},${ys[i]} ${xs[i + 1]},${ys[i + 1]} ${xs[i + 1]},${BOTTOM}`} fill={segmentFill(c)} stroke="var(--color-ink)" strokeWidth={0.6} />
      ))}
      <polyline points={xs.map((x, i) => `${x},${ys[i]}`).join(' ')} fill="none" stroke="var(--color-fg)" strokeWidth={1.5} strokeLinejoin="round" />

      {TIER_SPANS.map((t) => (
        <g key={t.label}>
          <line x1={xs[t.from]} x2={xs[t.from]} y1={BOTTOM} y2={BOTTOM + 6} stroke="var(--color-line)" />
          <text
            x={(xs[t.from] + xs[t.to]) / 2}
            y={BOTTOM + 18}
            textAnchor="middle"
            fill="var(--color-muted)"
            style={{ font: '600 10px var(--font-display)', letterSpacing: '0.03em', textTransform: 'uppercase' }}
          >
            {t.label}
          </text>
        </g>
      ))}

      <g aria-hidden>
        <line x1={sx} x2={sx} y1={sy} y2={sy - 22} stroke="var(--color-fg)" strokeWidth={1.5} />
        <path d={`M${sx} ${sy - 22} l-14 4 l14 4 z`} fill="var(--color-fg)" />
        <text x={sx - 18} y={sy - 12} textAnchor="end" fill="var(--color-fg)" style={{ font: '800 12px var(--font-display)', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
          Unreal
        </text>
      </g>

      {gap.length > 1 && me && <polyline points={gap.join(' ')} fill="none" stroke={jersey(me.player).hex} strokeWidth={4} strokeLinecap="round" strokeLinejoin="round" opacity={0.85} />}

      {labels.map(({ s, x, y, lx, ly, w }) => {
        const j = jersey(s.player)
        return (
          <g key={`label-${s.player.id}`} aria-hidden>
            <line x1={x} y1={y} x2={lx} y2={ly + LABEL_H / 2} stroke={j.hex} strokeWidth={1} />
            <rect x={lx - w / 2} y={ly - LABEL_H / 2} width={w} height={LABEL_H} rx={LABEL_H / 2} fill={j.hex} />
            <text x={lx} y={ly + 4.5} textAnchor="middle" fill={j.onHex} style={{ font: '700 12px var(--font-display)', letterSpacing: '0.02em' }}>
              {s.player.name}
            </text>
          </g>
        )
      })}

      {drawOrder.map((s) => {
        const [x, y] = point(s.standing.score)
        const j = jersey(s.player)
        const isMe = s.player.id === meId
        return (
          <g key={s.player.id} className="transition-transform duration-700 ease-out" style={{ transform: `translate(${x}px, ${y}px)` }} aria-hidden>
            {isMe && <circle r={13} fill="none" stroke="var(--color-fg)" strokeWidth={1.5} />}
            <circle r={9} fill={j.hex} stroke="var(--color-ink)" strokeWidth={2.5} />
            <text textAnchor="middle" y={4} fill={j.onHex} style={{ font: '800 11px var(--font-display)' }}>
              {initial(s.player.name)}
            </text>
          </g>
        )
      })}
    </svg>
  )
}
