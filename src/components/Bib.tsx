import { jersey } from '../lib/players'
import type { Player } from '../lib/types'

/**
 * Dorsal de carrera: papel blanco, franja del color del corredor y cuatro imperdibles.
 * El número es el orden en que se unió a la carrera (01, 02…).
 */
export function Bib({ player, number, size = 'md', ring = false, pulse = false }: { player: Player; number: number; size?: 'sm' | 'md' | 'lg'; ring?: boolean; pulse?: boolean }) {
  const j = jersey(player)
  const dims = size === 'sm' ? 'h-8 w-9 text-[1.05rem]' : size === 'lg' ? 'h-14 w-16 text-[2rem]' : 'h-10 w-11 text-[1.35rem]'
  const pin = size === 'lg' ? 'size-1.5' : 'size-1'
  return (
    <span
      aria-hidden
      className={`relative inline-grid shrink-0 place-items-center bg-[#fbf8f0] font-display leading-none font-extrabold text-ink shadow-[0_1px_2px_rgb(60_45_20/0.25)] ring-1 ring-ink/70 ${dims} ${ring ? 'outline-2 outline-offset-2 outline-ink' : ''} ${pulse ? 'animate-pulse' : ''}`}
      style={{ borderTop: `${size === 'lg' ? 7 : 5}px solid ${j.hex}` }}
    >
      {String(number).padStart(2, '0')}
      {['top-0.5 left-0.5', 'top-0.5 right-0.5', 'bottom-0.5 left-0.5', 'bottom-0.5 right-0.5'].map((pos) => (
        <span key={pos} className={`absolute rounded-full bg-ink/35 ${pin} ${pos}`} />
      ))}
    </span>
  )
}

/** Nombre del corredor subrayado con marcatextos de su color. */
export function Marked({ player, children }: { player: Pick<Player, 'color'>; children: React.ReactNode }) {
  return (
    <span className="marker" style={{ ['--m' as string]: jersey(player).hex }}>
      {children}
    </span>
  )
}
