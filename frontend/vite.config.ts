import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    proxy: {
      // 공공데이터 인증키는 백엔드(FastAPI)만 가진다
      '/api': 'http://localhost:8000',
    },
  },
})
