import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'

// base keeps asset paths correct on GitHub Pages (/dot-map/)
export default defineConfig({
  base: process.env.GITHUB_ACTIONS ? '/dot-map/' : '/',
  plugins: [vue()],
})
