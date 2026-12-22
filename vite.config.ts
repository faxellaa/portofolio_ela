import react from '@vitejs/plugin-react'
import { writeFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { defineConfig, type Plugin } from 'vite'

/**
 * Mode edit (?edit) saat `npm run dev`: tombol "Save layout" mengirim posisi benda ke sini,
 * lalu ditulis ke src/desk/layout.json. Hanya aktif di server dev, tidak ikut ke web online.
 */
function deskLayout(): Plugin {
  const file = fileURLToPath(new URL('./src/desk/layout.json', import.meta.url))
  return {
    name: 'desk-layout',
    apply: 'serve',
    configureServer(server) {
      server.middlewares.use('/__desk-layout', (req, res) => {
        if (req.method !== 'POST') {
          res.statusCode = 405
          return res.end()
        }
        let body = ''
        req.on('data', (c) => (body += c))
        req.on('end', async () => {
          try {
            const data = JSON.parse(body)
            if (typeof data !== 'object' || data === null || Array.isArray(data)) throw new Error('bad layout')
            await writeFile(file, JSON.stringify(data, null, 2) + '\n')
            res.end('ok')
          } catch {
            res.statusCode = 400
            res.end('invalid')
          }
        })
      })
    },
  }
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), deskLayout()],
})
