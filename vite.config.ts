import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'
export default defineConfig({
  plugins: [react()],
  build: { outDir: 'dist/public' },
  test: { exclude: ['tests/e2e/**', 'node_modules/**'] },
})
