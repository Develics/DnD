import { fileURLToPath } from 'node:url'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// Збірка вмісту програми. Код Майстра гри спільний із сайтом: ../src
export default defineConfig({
  root: fileURLToPath(new URL('.', import.meta.url)),
  publicDir: false,
  plugins: [react()],
  build: { outDir: 'dist/web', emptyOutDir: true },
})
