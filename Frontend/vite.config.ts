import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    host: true,
    allowedHosts: ['appdeploychecklist.oteatquick.work', 'localhost', '127.0.0.1'],
  },
  build: {
    outDir: '../Backend/public/dist',
    emptyOutDir: true,
  },
})
