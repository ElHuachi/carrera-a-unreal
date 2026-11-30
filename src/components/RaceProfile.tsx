import { MAX_SCORE, rankLabel, UNREAL } from '../lib/ranks'
import { initial, jersey } from '../lib/players'
import type { PlayerStats } from '../lib/stats'

const W = 360
const H = 236
const PAD = 14
const TOP = 46
const BOTTOM = H - 42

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

// Cada nivel es un puerto con su categoría, como en las etapas de montaña.
const TIER_SPANS: { label: string; from: number; to: number; cat: string | null }[] = [
  { label: 'Bronce', from: 0, to: 3, cat: null },
  { label: 'Plata', from: 3, to: 6, cat: '4ª' },
  { label: 'Oro', from: 6, to: 9, cat: '3ª' },
  { label: 'Platino', from: 9, to: 12, cat: '2ª' },
  { label: 'Diamante', from: 12, to: 15, cat: '1ª' },
  { label: 'Élite', from: 15, to: 16, cat: 'HC' },
  { label: 'Campeón', from: 16, to: 17, cat: 'HC' },
]

// Color por pendiente, como en los perfiles impresos: ocre suave → naranja → rojo → café quemado.
function segmentFill(climb: number): string {
  if (climb <= 5) return '#e6d6a6'
  if (climb <= 6) return '#e2b964'
  if (climb <= 8) return '#d98a3a'
  if (climb <= 12) return '#c4502b'
  return '#6b2a1d'
}
const darkSegment = (climb: number) => climb > 8

function point(score: number): [number, number] {
  const s = Math.max(0, Math.min(MAX_SCORE, score))
  const i = Math.min(UNREAL - 1, Math.floor(s / 100))
  const t = (s - i * 100) / 100
  return [xs[i] + (xs[i + 1] - xs[i]) * t, ys[i] + (ys[i + 1] - ys[i]) * t]
}

const LABEL_H = 17
const labelFont = { font: '800 12px var(--font-sans)', letterSpacing: '0.03em', textTransform: 'uppercase' } as const

/**
 * ranking: clasificación (el primero es el líder). meId: el corredor de este dispositivo.
 * Todos salen con su inicial; solo el líder y tú llevan banderín con el nombre, para que no se amontonen.
 */
export function RaceProfile({ ranking, meId }: { ranking: PlayerStats[]; meId: string | null }) {
  const leader = ranking[0]
  const me = ranking.find((s) => s.player.id === meId)
  const [sx, sy] = [xs[UNREAL], ys[UNREAL]]

  const labeled = [leader, me].filter((s, i, arr): s is PlayerStats => !!s && arr.findIndex((x) => x?.player.id === s.player.id) === i)
  // Si dos banderines se pisarían, el segundo sube un piso.
  const labels: { s: PlayerStats; x: number; y: number; lx: number; ly: number; w: number }[] = []
  for (const s of labeled) {
    const [x, y] = point(s.standing.score)
    const w = Math.max(30, s.player.name.length * 6.6 + 16)
    const lx = Math.max(PAD + w / 2, Math.min(W - PAD - 70 - w / 2, x))
    let ly = y - 30
    const prev = labels[labels.length - 1]
    if (prev && Math.abs(lx - prev.lx) < (w + prev.w) / 2 + 4 && Math.abs(ly - prev.ly) < LABEL_H + 4) ly = prev.ly - LABEL_H - 5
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
  const profile = xs.map((x, i) => `${x},${ys[i]}`).join(' ')

  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="block h-auto w-full overflow-visible" role="img" aria-label={`Perfil de la subida a Unreal. ${summary}`}>
      {/* Retícula de altitud: líneas punteadas cada 300 puntos */}
      {[300, 600, 900, 1200, 1500].map((v) => {
        const y = point(v)[1]
        return <line key={v} x1={PAD} x2={W - PAD} y1={y} y2={y} stroke="var(--color-rule)" strokeWidth={0.6} strokeDasharray="1.5 3" />
      })}

      {CLIMB.map((c, i) => (
        <polygon key={i} points={`${xs[i]},${BOTTOM} ${xs[i]},${ys[i]} ${xs[i + 1]},${ys[i + 1]} ${xs[i + 1]},${BOTTOM}`} fill={segmentFill(c)} stroke="var(--color-paper)" strokeWidth={0.7} />
      ))}
      {/* Sombra de imprenta bajo la línea del perfil */}
      <polyline points={profile} fill="none" stroke="var(--color-ink)" strokeWidth={2} strokeLinejoin="round" />

      {/* Categoría de cada puerto, dentro del relleno */}
      {TIER_SPANS.filter((t) => t.cat).map((t) => {
        const x = (xs[t.from] + xs[t.to]) / 2
        const dark = darkSegment(CLIMB[t.from])
        return (
          <text key={t.label} x={x} y={BOTTOM - 7} textAnchor="middle" fill={dark ? 'var(--color-paper)' : 'var(--color-ink)'} style={{ font: '800 9.5px var(--font-sans)', letterSpacing: '0.02em' }}>
            {t.cat}
          </text>
        )
      })}

      {/* Eje: suelo, marcas por subrango y nombre de cada nivel */}
      <line x1={PAD} x2={W - PAD} y1={BOTTOM} y2={BOTTOM} stroke="var(--color-ink)" strokeWidth={2} />
      {xs.map((x, i) => (
        <line key={i} x1={x} x2={x} y1={BOTTOM} y2={BOTTOM + (TIER_SPANS.some((t) => t.from === i) || i === UNREAL ? 7 : 3.5)} stroke="var(--color-ink)" strokeWidth={1} />
      ))}
      {TIER_SPANS.map((t) => (
        <g key={t.label}>
          <text x={xs[t.from] + 2} y={BOTTOM + 18} fill="var(--color-ink)" style={{ font: '800 9.5px var(--font-sans)', textTransform: 'uppercase', letterSpacing: '0.02em' }}>
            {t.label === 'Campeón' ? 'Camp.' : t.label === 'Diamante' ? 'Diam.' : t.label}
          </text>
          <text x={xs[t.from] + 2} y={BOTTOM + 30} fill="var(--color-muted)" style={{ font: '600 8.5px var(--font-sans)' }}>
            {t.from * 100}
          </text>
        </g>
      ))}

      {/* Meta en la cima */}
      <g aria-hidden>
        <line x1={sx} x2={sx} y1={sy} y2={sy - 30} stroke="var(--color-ink)" strokeWidth={1.5} />
        <path d={`M${sx} ${sy - 30} l-16 5 l16 5 z`} fill="var(--color-cota)" />
        <text x={sx - 20} y={sy - 21} textAnchor="end" fill="var(--color-cota)" style={{ font: '900 15px var(--font-display)', textTransform: 'uppercase', letterSpacing: '0.02em' }}>
          Meta · Unreal
        </text>
        <text x={sx - 20} y={sy - 9} textAnchor="end" fill="var(--color-muted)" style={{ font: '600 9px var(--font-sans)' }}>
          cota 1700
        </text>
      </g>

      {gap.length > 1 && me && (
        <g aria-hidden>
          <polyline points={gap.join(' ')} fill="none" stroke="var(--color-ink)" strokeWidth={7} strokeLinecap="round" strokeLinejoin="round" />
          <polyline points={gap.join(' ')} fill="none" stroke={jersey(me.player).hex} strokeWidth={4.5} strokeLinecap="round" strokeLinejoin="round" />
        </g>
      )}

      {labels.map(({ s, x, y, lx, ly, w }) => {
        const j = jersey(s.player)
        return (
          <g key={`label-${s.player.id}`} aria-hidden>
            <line x1={x} y1={y - 8} x2={lx} y2={ly + LABEL_H / 2} stroke="var(--color-ink)" strokeWidth={1} />
            <rect x={lx - w / 2} y={ly - LABEL_H / 2} width={w} height={LABEL_H} fill={j.hex} stroke="var(--color-ink)" strokeWidth={1.2} />
            <text x={lx} y={ly + 4.3} textAnchor="middle" fill="var(--color-ink)" style={labelFont}>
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
            {isMe && <circle r={12.5} fill="var(--color-paper)" stroke="var(--color-ink)" strokeWidth={1.5} />}
            <circle r={8.5} fill={j.hex} stroke="var(--color-ink)" strokeWidth={1.5} />
            <text textAnchor="middle" y={3.8} fill="var(--color-ink)" style={{ font: '800 10.5px var(--font-sans)' }}>
              {initial(s.player.name)}
            </text>
          </g>
        )
      })}
    </svg>
  )
}
