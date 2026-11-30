import { Check, Minus, Plus } from 'lucide-react'
import { useId, type ReactNode } from 'react'
import { COLOR_IDS, JERSEYS } from '../lib/players'
import { RANKS, TIERS, UNREAL } from '../lib/ranks'
import type { ColorId } from '../lib/types'

/** Campo de texto con subrayado de formulario impreso. */
export const inputClass =
  'w-full border-b-2 border-ink bg-transparent px-1 py-2.5 font-sans text-xl font-semibold outline-none placeholder:font-medium placeholder:text-muted/80 focus:border-cota'

/** Botón principal: tinta sólida. */
export const primaryButton =
  'inline-flex min-h-12 items-center justify-center gap-2 bg-ink px-5 font-display text-xl font-extrabold tracking-wide text-paper uppercase transition-[transform,background-color] hover:bg-[#35302a] active:translate-y-px disabled:opacity-40'

/** Botón secundario: solo contorno. */
export const ghostButton =
  'inline-flex min-h-11 items-center justify-center gap-2 px-4 font-sans text-base font-bold tracking-wide uppercase ring-1 ring-ink/60 transition-colors hover:bg-paper-2 hover:ring-ink'

export function Field({ label, hint, help, step, children }: { label: string; hint?: ReactNode; help?: ReactNode; step?: number; children: ReactNode }) {
  const id = useId()
  return (
    <div role="group" aria-labelledby={id} aria-describedby={help ? `${id}-help` : undefined} className="min-w-0 space-y-3">
      <div className="space-y-1">
        <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
          <h2 id={id} className="rubric flex items-baseline gap-2.5 text-[1.6rem] leading-[1.02]">
            {step && (
              <span aria-hidden className="grid size-6 shrink-0 translate-y-[-0.1em] place-items-center self-center bg-cota font-sans text-sm font-extrabold text-paper">
                {step}
              </span>
            )}
            {label}
          </h2>
          {hint && <span className="font-sans text-sm font-bold tracking-wide text-muted uppercase">{hint}</span>}
        </div>
        {help && (
          <p id={`${id}-help`} className="max-w-prose text-[0.95rem] leading-snug text-muted italic">
            {help}
          </p>
        )}
      </div>
      {children}
    </div>
  )
}

export function Stepper({
  value,
  onChange,
  min,
  max,
  label,
  step = 1,
}: {
  value: number
  onChange: (v: number) => void
  min: number
  max: number
  label: string
  step?: number
}) {
  const set = (v: number) => onChange(Math.max(min, Math.min(max, v)))
  const btn = 'grid w-16 place-items-center text-ink transition-colors hover:bg-paper-3 active:bg-ink active:text-paper disabled:opacity-30 disabled:hover:bg-transparent'
  return (
    <div className="flex items-stretch bg-[#fbf8f0] ring-2 ring-ink">
      <button type="button" aria-label={`Restar ${label}`} onClick={() => set(value - step)} disabled={value <= min} className={`${btn} border-r-2 border-ink`}>
        <Minus size={22} strokeWidth={2.5} />
      </button>
      <input
        type="number"
        inputMode="numeric"
        aria-label={label}
        value={value}
        min={min}
        max={max}
        onChange={(e) => set(Number(e.target.value) || min)}
        className="min-w-0 flex-1 bg-transparent py-2 text-center font-display text-[2.6rem] leading-none font-extrabold outline-none [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none"
      />
      <button type="button" aria-label={`Sumar ${label}`} onClick={() => set(value + step)} disabled={value >= max} className={`${btn} border-l-2 border-ink`}>
        <Plus size={22} strokeWidth={2.5} />
      </button>
    </div>
  )
}

export function Chip({
  active,
  onClick,
  children,
  color,
}: {
  active: boolean
  onClick: () => void
  children: ReactNode
  /** Color de maillot cuando está activo: { hex, onHex } */
  color?: { hex: string; onHex: string }
}) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      style={active && color ? { background: color.hex, color: 'var(--color-ink)', boxShadow: 'inset 0 0 0 2px var(--color-ink)' } : undefined}
      className={`min-h-11 shrink-0 px-3.5 font-sans text-[1.05rem] font-extrabold tracking-wide uppercase transition-colors ${
        active ? (color ? '' : 'bg-ink text-paper ring-2 ring-ink') : 'bg-transparent text-ink ring-1 ring-ink/45 ring-inset hover:bg-paper-2 hover:ring-ink'
      }`}
    >
      {children}
    </button>
  )
}

export function ColorPicker({ value, taken, onChange }: { value: ColorId; taken: ColorId[]; onChange: (c: ColorId) => void }) {
  return (
    <div className="grid grid-cols-3 gap-2 sm:grid-cols-6">
      {COLOR_IDS.map((c) => {
        const j = JERSEYS[c]
        const isTaken = taken.includes(c)
        const active = value === c
        return (
          <button
            key={c}
            type="button"
            disabled={isTaken}
            aria-pressed={active}
            onClick={() => onChange(c)}
            className={`group relative flex min-h-16 flex-col items-stretch overflow-hidden text-left transition disabled:cursor-not-allowed disabled:opacity-35 ${
              active ? 'ring-2 ring-ink' : 'ring-1 ring-ink/40 hover:ring-ink'
            }`}
          >
            <span aria-hidden className="h-7" style={{ background: j.hex, backgroundImage: isTaken ? 'repeating-linear-gradient(135deg, transparent 0 5px, rgb(28 25 21 / .35) 5px 6px)' : undefined }} />
            <span className="flex flex-1 items-center justify-between gap-1 bg-[#fbf8f0] px-2 font-sans text-sm font-extrabold tracking-wide uppercase">
              {j.label}
              {isTaken && <span className="sr-only">(ocupado)</span>}
              {active && <Check size={16} strokeWidth={3} aria-hidden />}
            </span>
          </button>
        )
      })}
    </div>
  )
}

export function PinInput({ value, onChange, label, autoFocus }: { value: string; onChange: (v: string) => void; label: string; autoFocus?: boolean }) {
  return (
    <label className="block space-y-1">
      <span className="block font-sans text-sm font-bold tracking-wide text-muted uppercase">{label}</span>
      <input
        type="password"
        inputMode="numeric"
        autoComplete="off"
        maxLength={4}
        autoFocus={autoFocus}
        value={value}
        placeholder="····"
        onChange={(e) => onChange(e.target.value.replace(/\D/g, '').slice(0, 4))}
        className="w-40 bg-[#fbf8f0] px-4 py-2.5 text-center font-display text-4xl font-extrabold tracking-[0.45em] ring-2 ring-ink outline-none placeholder:text-muted/60 focus:ring-cota"
      />
    </label>
  )
}

// Elegir rango: primero el nivel (Oro), luego la división (II) y el %.
export function RankPicker({ rankIndex, pct, onChange }: { rankIndex: number; pct: number; onChange: (rankIndex: number, pct: number) => void }) {
  const tier = RANKS[rankIndex].tier
  const tierStart = RANKS.findIndex((r) => r.tier === tier)
  const divisions = RANKS.filter((r) => r.tier === tier).length

  return (
    <div className="space-y-3">
      <div className="-mx-4 flex gap-1.5 overflow-x-auto px-4 pb-1">
        {TIERS.map((t) => {
          const start = RANKS.findIndex((r) => r.tier === t)
          return (
            <Chip key={t} active={t === tier} onClick={() => onChange(start + (t === tier ? rankIndex - tierStart : 0), start === UNREAL ? 0 : pct)}>
              {t}
            </Chip>
          )
        })}
      </div>
      {divisions > 1 && (
        <div className="grid grid-cols-3 gap-1.5">
          {['I', 'II', 'III'].map((d, i) => (
            <Chip key={d} active={rankIndex === tierStart + i} onClick={() => onChange(tierStart + i, pct)}>
              {tier} {d}
            </Chip>
          ))}
        </div>
      )}
      {rankIndex < UNREAL && (
        <div className="space-y-2">
          <Stepper label="porcentaje" value={pct} min={0} max={99} onChange={(v) => onChange(rankIndex, v)} />
          <input type="range" min={0} max={99} value={pct} aria-label="Porcentaje de progreso" onChange={(e) => onChange(rankIndex, Number(e.target.value))} className="w-full" />
        </div>
      )}
    </div>
  )
}
