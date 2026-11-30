# Carrera a Unreal

Web para que un grupo de amigos (hasta 6) registre partida por partida su progreso en Ranked Zero Build y vea quién llega primero a Unreal. El plan completo está en [PLAN.md](PLAN.md).

## Cómo se unen

1. **El organizador crea la carrera.** El primero que abre la web pone su nombre, su color, su rango actual y un PIN de 4 números, y queda como organizador.
2. **Invita a los demás.** En *Ajustes → Invitar amigos* tiene un link para mandar por WhatsApp o Discord.
3. **Cada amigo se une.** Abre el link y pone su nombre, un color libre, su rango y su PIN.
4. **Para entrar desde otro celular o compu**, cada quien toca su nombre y escribe su PIN.

Reglas:
- **Nombres y colores:** no se pueden repetir.
- **PIN:** después de 5 intentos fallidos seguidos, la entrada se bloquea 10 minutos.
- **Partidas:** cada quien solo puede borrar las que registró. Si juegan en equipo, uno puede registrar la partida de todos.
- **Si alguien olvida su PIN:** el organizador lo quita en *Ajustes → Corredores* y esa persona se vuelve a unir con el link. Sus partidas se pierden.
- **Ver sin entrar:** cualquiera con la dirección de la web puede ver la carrera sin unirse.

## Probarla en tu compu (modo local)

```bash
npm install
npm run dev
```

Abre http://localhost:5173. Sin Supabase configurado funciona en **modo local**: los datos se guardan solo en ese navegador. Sirve para probar, pero tus amigos no lo van a ver.

## Ponerla en línea (Supabase + Vercel)

1. **Crea la base de datos.** Abre una cuenta en https://supabase.com y crea un proyecto nuevo (el plan gratis alcanza).
2. **Crea las tablas.** Abre `supabase/schema.sql`, cópialo completo en *SQL Editor → New query* y da clic en *Run*. No hay que cambiar nada.
3. **Conecta la web.** En *Project Settings → API* copia la `Project URL` y la `anon public key`. Copia `.env.example` a `.env.local`, pégalas ahí y reinicia `npm run dev`.
4. **Publícala.** Sube el proyecto a GitHub, impórtalo en https://vercel.com y agrega `VITE_SUPABASE_URL` y `VITE_SUPABASE_ANON_KEY` en *Environment Variables*.
5. **Crea la carrera.** Abre la URL de Vercel. El primero en unirse va a ser el organizador.

## Rango automático desde Fortnite

Si un corredor pone su **usuario de Epic** en *Ajustes → Rango automático*, la web lee su rango de Ranked directo de Fortnite cada 3 minutos (mientras alguien la tenga abierta) y mueve su barra sola. En el historial esas entradas aparecen como "Rango de Fortnite".

- **De dónde sale el dato:** de la API pública de [Osirion](https://fnapi.osirion.gg/), que no es oficial de Epic. Hoy no pide API key (está en beta) y permite 50 consultas por minuto. Se usa el modo `ranked-br-combined`, porque Batalla campal y Cero construcción comparten el progreso.
- **Quién escribe:** la función `api/sincronizar.ts`, que Vercel publica sola. Con Supabase, solo ese servidor guarda el rango, así que nadie puede inventarse el de otro desde el navegador.
- **Qué gana:** si alguien registra una partida a mano después del último cambio en Fortnite, se respeta lo que registró.

Para activarlo en línea:

1. **Si ya tenías la carrera en Supabase**, corre `supabase/migracion-rango-automatico.sql` en *SQL Editor* (pasa la escalera a 22 rangos y agrega el usuario de Epic). Si empiezas de cero, `schema.sql` ya lo trae.
2. En Vercel, agrega en *Environment Variables* la **service role key** de Supabase como `SUPABASE_SERVICE_ROLE_KEY` (está en *Project Settings → API*). Es secreta: no la pongas con prefijo `VITE_` ni en `.env.local`.
3. Vuelve a publicar (*Redeploy*).

En modo local no hace falta configurar nada: con `npm run dev` la función corre en tu compu y cada navegador guarda su propio rango.
