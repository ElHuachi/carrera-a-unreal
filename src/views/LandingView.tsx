import { ArrowRight, BarChart3, ChevronDown, Eye, Flame, KeyRound, RefreshCw, Smartphone, Trophy, Users } from 'lucide-react'
import { useMemo, type ReactNode } from 'react'
import { RankLadder } from '../components/RankLadder'
import { computeStats, type Stats } from '../lib/stats'
import { MAX_PLAYERS, type Player, type Snapshot } from '../lib/types'

// Carrera de ejemplo para la vista previa cuando todavía no hay nadie inscrito.
const DEMO: Snapshot = {
  race: { seasonEnd: null, stake: '' },
  matches: [],
  players: (
    [
      ['Rulo', 'lima', 13, 40],
      ['Alan', 'amarillo', 11, 72],
      ['Memo', 'magenta', 9, 15],
      ['Pato', 'cian', 6, 55],
    ] as const
  ).map(
    ([name, color, startRank, startPct], i): Player => ({
      id: `demo-${i}`,
      name,
      color,
      startRank,
      startPct,
      isOrganizer: i === 0,
      createdAt: `2026-11-0${i + 1}T00:00:00Z`,
      epicName: null,
    }),
  ),
}

const goldButton =
  'inline-flex min-h-14 items-center justify-center gap-2.5 rounded-lg bg-gold px-7 font-display text-[1.5rem] font-black text-ink uppercase shadow-[0_6px_0_0_#b8860b,0_18px_30px_-10px_rgb(3_6_40/0.7)] transition-transform hover:-translate-y-0.5 active:translate-y-1 active:shadow-[0_2px_0_0_#b8860b]'
const glassButton =
  'inline-flex min-h-14 items-center justify-center gap-2 rounded-lg bg-white/12 px-6 font-sans text-lg font-extrabold tracking-wide text-white uppercase ring-1 ring-white/45 backdrop-blur-md transition-colors hover:bg-white/22'
const kicker = 'font-sans text-[0.85rem] font-extrabold tracking-[0.16em] uppercase'

function Section({ id, title, kickerText, children }: { id: string; title: string; kickerText: string; children: ReactNode }) {
  return (
    <section aria-labelledby={id} className="panel px-5 py-9 sm:px-10 sm:py-12">
      <p className={`${kicker} text-cota`}>{kickerText}</p>
      <h2 id={id} className="rubric mt-2 mb-8 text-[2.4rem] text-balance sm:text-[3rem]">
        {title}
      </h2>
      {children}
    </section>
  )
}

const STEPS = [
  {
    title: 'Arma la carrera',
    text: `Quien la crea queda como organizador y manda un link por WhatsApp o Discord. Pueden entrar hasta ${MAX_PLAYERS} amigos, cada uno con su color.`,
  },
  {
    title: 'Conecta tu cuenta de Epic',
    text: 'Pon tu usuario de Epic y tu barra se mueve sola con tu rango real de Ranked. Si prefieres, también puedes registrar cada partida a mano.',
  },
  {
    title: 'Llega primero a Unreal',
    text: 'Todos salen de su rango actual. Gana quien llegue primero a Unreal o, si se acaba la temporada, quien vaya arriba en la tabla.',
  },
]

const FEATURES: { icon: typeof Trophy; title: string; text: string }[] = [
  { icon: RefreshCw, title: 'Rango automático', text: 'Lee tu rango de Ranked cada pocos minutos y actualiza tu barra sin que tengas que hacer nada.' },
  { icon: BarChart3, title: 'Los 22 rangos', text: 'De Bronce I a Unreal, con Élite y As divididos en I, II y III, igual que en el juego.' },
  { icon: Flame, title: 'Rachas y avisos', text: 'Ve quién lleva más partidas seguidas subiendo, quién llegó a Diamante y cuánto le falta a cada uno.' },
  { icon: Users, title: 'Partidas en equipo', text: 'Si jugaron juntos, uno registra la partida de todos en un solo paso.' },
  { icon: KeyRound, title: 'Sin cuentas ni correos', text: 'Entras con tu nombre y un PIN de 4 números. Nada de contraseñas ni registros largos.' },
  { icon: Smartphone, title: 'Hecha para el celular', text: 'Registras tu partida en segundos al salir del juego, desde donde estés.' },
]

const FAQ = [
  {
    q: '¿Cuesta algo?',
    a: 'No. Es un proyecto de fans, gratis y sin anuncios.',
  },
  {
    q: '¿Es oficial de Fortnite?',
    a: 'No. No tiene relación con Epic Games. El rango automático usa la API pública de Osirion, que tampoco es oficial; si algún día deja de responder, puedes seguir registrando a mano.',
  },
  {
    q: '¿Qué modo de Ranked cuenta?',
    a: 'El de Batalla campal, que desde 2026 comparte progreso con Cero construcción. Si alguien registra una partida a mano después del último cambio en el juego, se respeta lo que registró.',
  },
  {
    q: '¿Los demás pueden ver mi progreso?',
    a: 'Sí, cualquiera con el link de la carrera puede verla. Para registrar o cambiar algo hace falta tu PIN.',
  },
]

export function LandingView({ snap, stats, onStart, onWatch }: { snap: Snapshot; stats: Stats; onStart: () => void; onWatch: () => void }) {
  const live = snap.players.length > 0
  const preview = useMemo(() => (live ? stats.ranking : computeStats(DEMO).ranking), [live, stats])
  const startLabel = live ? 'Entrar a la carrera' : 'Crear la carrera'

  return (
    <div className="mx-auto max-w-5xl px-4 pt-[max(1rem,env(safe-area-inset-top))] pb-10">
      {/* Barra superior */}
      <header className="flex items-center justify-between gap-3 py-2">
        <span className="on-art font-display text-[1.6rem] leading-none font-black uppercase italic">
          Carrera a <span className="text-gold">Unreal</span>
        </span>
        <button type="button" onClick={onStart} className="rounded-md bg-white/12 px-4 py-2 font-sans text-sm font-extrabold tracking-wide text-white uppercase ring-1 ring-white/40 backdrop-blur-md hover:bg-white/22">
          {live ? 'Entrar' : 'Empezar'}
        </button>
      </header>

      {/* Portada */}
      <section className="grid items-center gap-10 pt-10 pb-14 sm:pt-16 lg:grid-cols-[1.05fr_1fr] lg:gap-12 lg:pb-20">
        <div className="space-y-6">
          <p className={`${kicker} inline-flex items-center gap-2 rounded-full bg-ink/55 px-3.5 py-1.5 text-gold ring-1 ring-gold/40 backdrop-blur-md`}>
            <Trophy size={15} strokeWidth={2.75} aria-hidden /> Ranked entre amigos
          </p>
          <h1 className="on-art font-display text-[4.6rem] leading-[0.8] font-black tracking-[-0.01em] uppercase italic sm:text-[6.8rem]">
            Carrera
            <br />a <span className="text-gold">Unreal</span>
          </h1>
          <p className="max-w-lg text-[1.25rem] leading-snug text-white [text-shadow:0_1px_3px_rgb(5_10_46/0.8)]">
            Tú y tus amigos salen del rango en el que van. La web sigue el Ranked de cada uno y les dice quién va ganando. El primero en llegar a Unreal se lleva la carrera.
          </p>
          <div className="flex flex-wrap gap-3 pt-1">
            <button type="button" onClick={onStart} className={goldButton}>
              {startLabel} <ArrowRight size={22} strokeWidth={3} aria-hidden />
            </button>
            {live && (
              <button type="button" onClick={onWatch} className={glassButton}>
                <Eye size={20} aria-hidden /> Ver cómo va
              </button>
            )}
          </div>
          <ul className="flex flex-wrap gap-x-5 gap-y-2 pt-2 font-sans text-[0.95rem] font-bold tracking-wide text-white/90 uppercase [text-shadow:0_1px_2px_rgb(5_10_46/0.8)]">
            <li>Hasta {MAX_PLAYERS} jugadores</li>
            <li aria-hidden className="text-gold">◆</li>
            <li>22 rangos</li>
            <li aria-hidden className="text-gold">◆</li>
            <li>Rango automático</li>
          </ul>
        </div>

        {/* Vista previa con la carrera real (o una de ejemplo) */}
        <figure className="panel relative px-5 pt-6 pb-5 sm:px-6 lg:rotate-[1.2deg]">
          <div className="mb-4 flex items-baseline justify-between gap-3">
            <figcaption className="rubric text-[1.6rem]">{live ? 'La carrera ahora' : 'Así se ve'}</figcaption>
            <span className={`${kicker} rounded-full px-2.5 py-1 text-[0.7rem] ${live ? 'bg-up/15 text-up' : 'bg-paper-3 text-muted'}`}>{live ? '● En vivo' : 'Ejemplo'}</span>
          </div>
          <RankLadder ranking={preview.slice(0, 4)} meId={null} />
        </figure>
      </section>

      <div className="space-y-6">
        <Section id="como" kickerText="Cómo funciona" title="Tres pasos y a subir">
          <ol className="grid gap-6 sm:grid-cols-3">
            {STEPS.map((s, i) => (
              <li key={s.title} className="relative space-y-2.5 rounded-xl bg-paper-2 p-5 pt-7">
                <span aria-hidden className="absolute -top-4 left-5 grid size-9 place-items-center rounded-lg bg-cota font-display text-xl font-black text-white shadow-md">
                  {i + 1}
                </span>
                <h3 className="font-sans text-[1.35rem] leading-tight font-extrabold uppercase">{s.title}</h3>
                <p className="leading-snug text-muted">{s.text}</p>
              </li>
            ))}
          </ol>
        </Section>

        <Section id="todo" kickerText="Todo incluido" title="Lo que trae la carrera">
          <ul className="grid gap-x-8 gap-y-7 sm:grid-cols-2 lg:grid-cols-3">
            {FEATURES.map(({ icon: Icon, title, text }) => (
              <li key={title} className="flex gap-4">
                <span aria-hidden className="grid size-11 shrink-0 place-items-center rounded-lg bg-ink text-gold">
                  <Icon size={22} strokeWidth={2.25} />
                </span>
                <div className="space-y-1">
                  <h3 className="font-sans text-xl leading-tight font-extrabold uppercase">{title}</h3>
                  <p className="leading-snug text-muted">{text}</p>
                </div>
              </li>
            ))}
          </ul>
        </Section>

        <Section id="preguntas" kickerText="Dudas" title="Preguntas frecuentes">
          <div className="divide-y divide-ink/15 border-y border-ink/15">
            {FAQ.map(({ q, a }) => (
              <details key={q} className="group">
                <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-4 py-3 font-sans text-xl font-extrabold uppercase">
                  {q}
                  <ChevronDown size={22} strokeWidth={2.5} aria-hidden className="shrink-0 transition-transform group-open:rotate-180" />
                </summary>
                <p className="max-w-prose pb-5 leading-relaxed text-muted">{a}</p>
              </details>
            ))}
          </div>
        </Section>

        {/* Llamado final */}
        <section className="rounded-[14px] bg-ink/70 px-6 py-12 text-center ring-1 ring-white/20 backdrop-blur-md sm:py-16">
          <h2 className="on-art font-display text-[3rem] leading-[0.85] font-black uppercase italic sm:text-[4.2rem]">
            ¿Quién llega <span className="text-gold">primero?</span>
          </h2>
          <p className="mx-auto mt-4 max-w-md text-lg leading-snug text-white/85">Arma la carrera en un minuto y manda el link a tus amigos.</p>
          <button type="button" onClick={onStart} className={`mt-8 ${goldButton}`}>
            {startLabel} <ArrowRight size={22} strokeWidth={3} aria-hidden />
          </button>
        </section>
      </div>

      <p className="mt-8 px-2 text-center font-sans text-xs font-bold tracking-wide text-white/75 uppercase [text-shadow:0_1px_2px_rgb(5_10_46/0.8)]">
        Proyecto de fans, sin relación con Epic Games. Fortnite e imágenes del juego © Epic Games.
      </p>
    </div>
  )
}
