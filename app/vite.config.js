import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import fs from 'fs'
import path from 'path'
import { fileURLToPath } from 'url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))

export default defineConfig({
  plugins: [
    react(),
    {
      name: 'serve-api-key',
      configureServer(server) {
        server.middlewares.use((req, res, next) => {
          if (req.url === '/api-key.txt' || req.url === '/api-key.txt/') {
            const keyPath = path.resolve(__dirname, '../광주서구음식점api_key.txt')
            try {
              const key = fs.readFileSync(keyPath, 'utf8').trim()
              res.setHeader('Content-Type', 'text/plain; charset=utf-8')
              res.end(key)
            } catch {
              res.statusCode = 404
              res.end('')
            }
            return
          }
          next()
        })
      },
    },
  ],
  server: { port: 3000 },
})
