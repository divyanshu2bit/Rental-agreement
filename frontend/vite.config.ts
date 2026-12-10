import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = dirname(fileURLToPath(import.meta.url))

export default defineConfig({
  plugins: [react()],
  build: {
    rollupOptions: {
      input: {
        index: resolve(root, 'index.html'),
        dashboard: resolve(root, 'dashboard.html'),
        agreements: resolve(root, 'agreements.html'),
        properties: resolve(root, 'properties.html'),
        tenants: resolve(root, 'tenants.html'),
        tenant: resolve(root, 'tenant.html'),
      },
    },
  },
})

