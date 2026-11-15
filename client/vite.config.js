import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// Configure Vite with React plugin and proxy for Express backend API
export default defineConfig({
  plugins: [react()],
  server: {
    port: 3000,
    proxy: {
      '/api': {
        target: 'http://localhost:5000',
        changeOrigin: true,
      },
    },
  },
})
