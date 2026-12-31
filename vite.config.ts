import { fileURLToPath } from 'node:url'
import react from '@vitejs/plugin-react'
import tailwind from '@tailwindcss/vite'
import { defineConfig } from 'vite'
import { devConfig } from './server/dev-config'

const path = (relative: string) => fileURLToPath(new URL(relative, import.meta.url))

export default defineConfig(({ command }) => {
  const { origin, socketPort } = command === 'serve' ? devConfig() : { origin: new URL('http://localhost:5173'), socketPort: 3100 }
  return {
    root: path('./client'),
    plugins: [react(), tailwind()],
    server: {
      host: origin.hostname,
      port: Number(origin.port),
      strictPort: true,
      fs: { allow: [path('./client'), path('./shared'), path('./node_modules')] },
      proxy: {
        '/socket.io': { target: `http://127.0.0.1:${socketPort}`, ws: true },
        '/api': { target: `http://127.0.0.1:${socketPort}` },
      },
    },
  }
})
