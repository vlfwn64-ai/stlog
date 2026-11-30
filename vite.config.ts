import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// GitHub Pages 주소가 /stlog/ 아래라서 base를 맞춘다 (미리보기는 /stlog/preview/)
export default defineConfig({
  base: process.env.VITE_BASE ?? '/stlog/',
  plugins: [react()],
})
