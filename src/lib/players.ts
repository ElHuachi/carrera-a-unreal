import type { ColorId, Player } from './types'

// Un maillot por corredor. Los colores se aplican con style porque dependen de cada jugador.
export const JERSEYS: Record<ColorId, { label: string; hex: string; onHex: string }> = {
  amarillo: { label: 'Amarillo', hex: '#ffd21f', onHex: '#1c1600' },
  magenta: { label: 'Magenta', hex: '#ff52a8', onHex: '#24000f' },
  cian: { label: 'Cian', hex: '#3fd2ff', onHex: '#00202b' },
  lima: { label: 'Lima', hex: '#a3e65a', onHex: '#122100' },
  naranja: { label: 'Naranja', hex: '#ff9a3c', onHex: '#2a1300' },
  violeta: { label: 'Violeta', hex: '#b99bff', onHex: '#170a33' },
}

export const COLOR_IDS = Object.keys(JERSEYS) as ColorId[]

export const jersey = (p: Pick<Player, 'color'>) => JERSEYS[p.color] ?? JERSEYS.amarillo

export const initial = (name: string) => (name.trim()[0] ?? '?').toUpperCase()

export const byId = (players: Player[], id: string | null | undefined) => players.find((p) => p.id === id)

export const sameName = (a: string, b: string) => a.trim().toLocaleLowerCase('es-MX') === b.trim().toLocaleLowerCase('es-MX')

export const validPin = (pin: string) => /^\d{4}$/.test(pin)
