import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  // Відносні шляхи: працює і в корені домену, і на GitHub Pages (/deadline-tracker/)
  base: './',
  plugins: [react()],
})
