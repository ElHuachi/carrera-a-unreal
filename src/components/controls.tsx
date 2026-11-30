import { Check, Minus, Plus } from 'lucide-react'
import { useId, type ReactNode } from 'react'
import { COLOR_IDS, JERSEYS } from '../lib/players'
import { RANKS, TIERS, UNREAL } from '../lib/ranks'
import type { ColorId } from '../lib/types'

export function Field({ label, hint, help, step, children }: { label: string; hint?: ReactNode; help?: ReactNode; step?: number; children: ReactNode }) {
  const id = useId()
  return (
    <div role="group" aria-labelledby={id} aria-describedby={help ? `${id}-help` : undefined} className="min-w-0 space-y-2.5">
      <div className="space-y-1">
        <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
          <h2 id={id} className="flex items-baseline gap-2 font-display text-lg font-bold tracking-wide uppercase">
            {step && <span className="text-muted">{step}.</span>}
            {label}
          </h2>
          {hint && <span className="text-sm text-muted">{hint}</span>}
        </div>
        {help && (
          <p id={`${id}-help`} className="text-sm text-muted">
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
  return (
    <div className="flex items-stretch overflow-hidden rounded-xl bg-ink-2 ring-1 ring-line">
      <button type="button" aria-label={`Restar ${label}`} onClick={() => set(value - step)} disabled={value <= min} className="grid w-14 place-items-center text-fg transition-colors hover:bg-ink-3 disabled:opacity-35">
        <Minus size={20} />
      </button>
      <input
        type="number"
        inputMode="numeric"
        aria-label={label}
        value={value}
        min={min}
        max={max}
        onChange={(e) => set(Number(e.target.value) || min)}
        className="min-w-0 flex-1 bg-transparent py-3 text-center font-display text-3xl font-bold outline-none [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none"
      />
      <button type="button" aria-label={`Sumar ${label}`} onClick={() => set(value + step)} disabled={value >= max} className="grid w-14 place-items-center text-fg transition-colors hover:bg-ink-3 disabled:opacity-35">
        <Plus size={20} />
      </button>
    </div>
  )
}

export function Chip({
  active,
  onClick,
  children,
  activeClass = 'bg-fg text-ink',
  color,
}: {
  active: boolean
  onClick: () => void
  children: ReactNode
  activeClass?: string
  /** Color de maillot cuando está activo: { hex, onHex } */
  color?: { hex: string; onHex: string }
}) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      style={active && color ? { background: color.hex, color: color.onHex } : undefined}
      className={`min-h-11 shrink-0 rounded-full px-4 font-display text-base font-semibold tracking-wide uppercase transition-colors ${
        active ? activeClass : 'bg-ink-2 text-fg ring-1 ring-line hover:bg-ink-3'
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
            className={`flex min-h-12 items-center justify-center gap-2 rounded-xl px-2 text-sm font-semibold ring-1 transition disabled:cursor-not-allowed disabled:opacity-35 ${
              active ? 'ring-2 ring-fg' : 'ring-line hover:bg-ink-3'
            }`}
          >
            <span aria-hidden className="size-4 shrink-0 rounded-full" style={{ background: j.hex }} />
            {j.label}
            {isTaken && <span className="sr-only">(ocupado)</span>}
            {active && <Check size={16} aria-hidden />}
          </button>
        )
      })}
    </div>
  )
}

export function PinInput({ value, onChange, label, autoFocus }: { value: string; onChange: (v: string) => void; label: string; autoFocus?: boolean }) {
  return (
    <input
      type="password"
      inputMode="numeric"
      autoComplete="off"
      maxLength={4}
      aria-label={label}
      autoFocus={autoFocus}
      value={value}
      placeholder="••••"
      onChange={(e) => onChange(e.target.value.replace(/\D/g, '').slice(0, 4))}
      className="w-40 rounded-xl bg-ink-2 px-4 py-3 text-center font-display text-3xl font-bold tracking-[0.5em] ring-1 ring-line outline-none placeholder:text-muted focus:ring-fg"
    />
  )
}

// Elegir rango: primero el nivel (Oro), luego la división (II) y el %.
export function RankPicker({ rankIndex, pct, onChange }: { rankIndex: number; pct: number; onChange: (rankIndex: number, pct: number) => void }) {
  const tier = RANKS[rankIndex].tier
  const tierStart = RANKS.findIndex((r) => r.tier === tier)
  const divisions = RANKS.filter((r) => r.tier === tier).length

  return (
    <div className="space-y-3">
      <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1">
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
        <div className="grid grid-cols-3 gap-2">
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
