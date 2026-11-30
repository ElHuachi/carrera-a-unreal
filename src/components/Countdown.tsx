import { useEffect, useState } from 'react'

export function Countdown({ seasonEnd }: { seasonEnd: string | null }) {
  const [now, setNow] = useState(Date.now())
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 60_000)
    return () => clearInterval(id)
  }, [])
  if (!seasonEnd) return null
  const end = new Date(seasonEnd + 'T23:59:59').getTime()
  const ms = end - now
  if (ms <= 0) return <span>temporada finalizada</span>
  const days = Math.floor(ms / 86_400_000)
  const hours = Math.floor((ms % 86_400_000) / 3_600_000)
  const mins = Math.floor((ms % 3_600_000) / 60_000)
  const parts: string[] = []
  if (days > 0) parts.push(`${days}d`)
  if (hours > 0 || days > 0) parts.push(`${hours}h`)
  parts.push(`${mins}m`)
  return <span>{parts.join(' ')}</span>
}
