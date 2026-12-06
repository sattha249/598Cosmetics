import { fileURLToPath, URL } from 'node:url'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// The backend in development (backend: npm run dev)
const API_TARGET = process.env.API_PROXY_TARGET ?? 'http://localhost:4000'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  server: {
    // same-origin in dev: no CORS needed, and dev uploads (/uploads) load from the backend
    proxy: {
      '/api': API_TARGET,
      '/uploads': API_TARGET,
    },
  },
})
