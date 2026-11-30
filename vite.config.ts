import { defineConfig, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

// En producción Vercel publica api/*.ts como funciones. En `npm run dev` las servimos desde aquí con el mismo código.
function localApi(): Plugin {
  return {
    name: 'local-api',
    configureServer(server) {
      server.middlewares.use('/api/sincronizar', async (incoming, res) => {
        // Sin @types/node: solo usamos estos dos campos de la petición.
        const req = incoming as unknown as { method?: string; originalUrl?: string; url?: string }
        try {
          const mod = await server.ssrLoadModule('/api/sincronizar.ts')
          const handler = req.method === 'POST' ? mod.POST : req.method === 'GET' ? mod.GET : null
          if (!handler) {
            res.statusCode = 405
            res.end()
            return
          }
          const response: Response = await handler(new Request(`http://localhost${req.originalUrl ?? req.url}`, { method: req.method }))
          res.statusCode = response.status
          response.headers.forEach((value, key) => res.setHeader(key, value))
          res.end(await response.text())
        } catch (e) {
          res.statusCode = 500
          res.end(JSON.stringify({ error: (e as Error).message }))
        }
      })
    },
  }
}

export default defineConfig({
  plugins: [react(), tailwindcss(), localApi()],
})
