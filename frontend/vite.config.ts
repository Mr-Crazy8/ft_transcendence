import fs from 'node:fs'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig } from 'vite'

const sslCert = '/etc/nginx/ssl/we.crt'
const sslKey = '/etc/nginx/ssl/we.key'
const httpsConfig =
  fs.existsSync(sslCert) && fs.existsSync(sslKey)
    ? { cert: fs.readFileSync(sslCert), key: fs.readFileSync(sslKey) }
    : undefined

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    host: '0.0.0.0',
    allowedHosts: true,
    https: httpsConfig,
    hmr: {
      protocol: 'wss',
      clientPort: 8443,
      overlay: false,
    },
  },
})
