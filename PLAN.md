# Carrera a Unreal — Plan de la web

Web compartida para que un grupo de amigos (hasta 6) registre, partida por partida, su progreso en **Ranked Zero Build** de Fortnite y vean quién llega antes a **Unreal**.

> **Actualización:** la carrera ya no es solo de dos. Ahora pueden ser de 2 a 6 corredores, que se unen con un link de invitación, un color y un PIN. La pantalla principal muestra una tabla de posiciones. Lo que abajo dice "los dos" ahora aplica a todo el grupo.

> Plan hecho con Impeccable (`shape` + principios de `new-work`) y UI/UX Pro Max (design system + checklist). Sin código todavía.

---

## 1. Trabajo y público

- **Quién:** ustedes, de 2 a 6 amigos. Cualquiera más puede ver el marcador sin unirse.
- **Cuándo:** justo al terminar una partida, con el celular en la mano y el lobby cargando. Tienes 15–30 segundos y ganas de saber si vas por delante.
- **Modo Impeccable:** **Operate** (registrar y consultar rápido) con un único momento **Experience**: la vista de la carrera.
- **Éxito:** registrar una partida en menos de 10 segundos y entender en 1 vistazo quién va ganando y por cuánto.

## 2. Lo que solo esta web puede decir

No es un tracker de stats genérico: es **una carrera entre dos personas**. Todo gira alrededor de una cifra: **la distancia entre los dos** en el camino a Unreal.

### Modelo del rango (la base de todo)

Zero Build tiene 18 escalones. Cada uno se convierte a una puntuación continua:

| # | Rango | # | Rango | # | Rango |
|---|---|---|---|---|---|
| 0–2 | Bronce I–III | 9–11 | Platino I–III | 15 | Élite |
| 3–5 | Plata I–III | 12–14 | Diamante I–III | 16 | Campeón |
| 6–8 | Oro I–III | | | 17 | **Unreal (meta)** |

`puntuación = índice × 100 + % de progreso` → Bronce I 0% = 0, Unreal = 1700.
La **diferencia** entre los dos se muestra en lenguaje humano: *"Alan va 1 subrango y 35% por delante"*.

## 3. Dirección visual

**Recomendación de UI/UX Pro Max:** fondo casi negro + morado neón (#7C3AED) + rosa, tipografía Russo One / Chakra Petch, efectos 3D.
**Criterio de Impeccable:** "casi negro con un acento neón y bordes brillantes" es justo uno de los looks que la IA repite sin pensar, y copiar el HUD del juego sería un disfraz. Me quedo con la checklist de UI/UX Pro Max y cambio el mundo visual.

### Dirección propuesta: "Etapa de montaña"

La subida a Unreal se dibuja como el **perfil de altimetría de una etapa ciclista** (estilo Tour/Vuelta): una línea de montaña con los 18 escalones como cotas y los dos jugadores como dos corredores sobre ella. La distancia entre ellos es la "diferencia" del ciclismo.

- **Por qué encaja:** una carrera de dos por subir, con puertos (Diamante, Élite, Campeón) y una cima (Unreal). Se entiende sin explicar nada.
- **Color (estrategia "Full palette"):** fondo asfalto azul tinta (no negro puro). **Cada jugador tiene su maillot**: amarillo intenso para uno y magenta para el otro, y esos colores ocupan mucha superficie (tarjetas, líneas, botones de cada uno). Verde para subidas y rojo para bajadas, solo en los deltas.
- **Tipografía:** condensada de cartelería deportiva para cifras y rangos (p. ej. *Barlow Condensed*, con números tabulares) + una sans de interfaz robusta para el resto (p. ej. *Inter*).
- **Escena física:** de noche, en el cuarto, con el celular → **modo oscuro por defecto**, con contraste alto (mínimo 4.5:1).
- **Sin logos ni arte oficial de Epic/Fortnite.** Solo los nombres de los rangos, y en el pie: "No afiliado con Epic Games".

**Alternativas por si no te convence:** (a) *Cartel de boxeo "tale of the tape"*: los dos cara a cara con sus números; (b) *Torre de tiempos de F1*: tabla en vivo con gaps. Hay una opción "estándar" (dashboard gamer oscuro), pero no es la recomendada.

## 4. Pantallas

1. **Carrera (inicio)**
   - Perfil de montaña con los dos corredores, el rango y el % de cada uno, y la frase de la diferencia.
   - Debajo: racha actual, última partida de cada uno y "partidas jugadas hoy".
   - **Botón fijo "Registrar partida"** abajo en el celular, al alcance del pulgar.
2. **Registrar partida** (lo más importante: menos de 10 s)
   - ¿Quién? Por defecto, tú.
   - Puesto (stepper 1–100 con atajos: Victoria, Top 5, Top 10, Top 25).
   - Eliminaciones (stepper).
   - Rango y % tras la partida: **precargado con el último valor**, y solo ajustas el %. El delta se calcula solo.
   - Interruptor "Jugamos juntos (dúo/escuadra)" para que la partida cuente para los dos.
   - Nota opcional. Al guardar: confirmación con el delta (+12% ▲) y vuelta a Carrera.
3. **Historial:** lista por jugador y día, con filtros (yo / él / juntos). Cada uno puede editar o borrar solo sus partidas.
4. **Comparativa**
   - Gráfica de puntuación en el tiempo (las dos líneas con su color).
   - Medias: % ganado por partida, puesto medio, eliminaciones.
   - Mejor sesión y **proyección**: "a este ritmo, Unreal en ~N partidas".
5. **Reglas de la carrera:** fecha de inicio, meta (Unreal), fin de temporada, la apuesta (qué paga el que pierda), nombres y colores.
6. **Meta:** pantalla de victoria cuando uno llega a Unreal (el ganador sube a la cima y el otro aparece en el perfil donde se quedó).

## 5. Estados que hay que diseñar

- **Vacío:** ninguno ha jugado → invitación a "Registrar la primera partida" y a poner el rango inicial.
- **Solo uno ha empezado.**
- **Empate exacto.**
- **Bajada de rango** (delta negativo): se muestra claro, sin dramatismo.
- **Unreal alcanzado:** la carrera termina y el historial queda congelado.
- **Reset de temporada:** se archiva la carrera y se puede empezar una nueva.
- **Sin conexión o error al guardar:** la partida se queda en cola local y se reintenta, sin perder datos.
- **Rangos de datos realistas:** 0 a ~500 partidas por persona en una temporada.

## 6. Técnica

- **Frontend:** Vite + React + TypeScript + Tailwind. Mobile-first, con breakpoints a 375 / 768 / 1024 / 1440.
- **Datos compartidos en tiempo real:** **Supabase** (Postgres + Realtime, plan gratis). Cuando uno registra, el otro lo ve al momento.
- **Acceso:** link de invitación del organizador + nombre, color y PIN de 4 números. Las escrituras pasan por funciones del servidor que comprueban el PIN; cada quien solo borra lo que registró.
- **Hosting:** Vercel (gratis), con una URL que compartís.
- **Registro manual:** que yo sepa, no hay una API oficial que dé el % de rango de Ranked, así que el registro es manual. Las stats de partidas automáticas quedan como mejora futura.

### Tablas

- `players`: id, nombre, color, email.
- `race`: inicio, meta, fin_temporada, apuesta, estado, ganador.
- `matches`: id, player_id, fecha, puesto, eliminaciones, rango_índice, porcentaje, puntuación, delta, jugada_juntos, grupo_id, nota.

## 7. Calidad (checklist de UI/UX Pro Max + Impeccable)

- Iconos SVG (Lucide), nunca emojis como iconos.
- Objetivos táctiles de al menos 44 px. Foco visible al navegar con teclado.
- Respetar `prefers-reduced-motion`: la animación de los corredores subiendo se desactiva.
- Hover y transiciones de 150–300 ms. Las cifras usan números tabulares para que no "bailen".
- Contraste de 4.5:1 como mínimo, y los dos colores de jugador también distinguibles para daltónicos (además del color, cada uno lleva su inicial o forma).
- Antes de dar algo por terminado: `impeccable critique` + `audit` sobre lo construido.

## 8. Fases

| Fase | Contenido | Resultado |
|---|---|---|
| **0. Decidir** | Confirmar dirección visual, nombre y reglas | Este plan aprobado |
| **1. MVP** | Supabase + login, registrar partida, Carrera (versión simple), Historial | Ya pueden competir |
| **2. Carrera bonita** | Perfil de montaña animado, frase de la diferencia, Comparativa con gráficas y proyección | La experiencia completa |
| **3. Detalles** | Pantalla de victoria, reglas y apuesta, reset de temporada, cola sin conexión, PWA instalable | Pulido final |

## 9. Decisiones abiertas (para ustedes)

- ¿La meta es **Unreal** o otro rango? ¿Qué pasa si se acaba la temporada sin que nadie llegue? (Propuesta: gana quien tenga más puntuación.)
- ¿Las partidas jugadas juntos se registran una vez para los dos o cada uno la suya? (Propuesta: una vez, con el % de cada uno.)
- ¿Qué rango tiene cada uno ahora mismo? Es el punto de partida.
- ¿Cómo se llama la web?
