import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// GitHub Pages 주소가 /stlog/ 아래라서 base를 맞춘다 (미리보기는 /stlog/preview/)
export default defineConfig({
  base: process.env.VITE_BASE ?? '/stlog/',
  plugins: [
    react(),
    // 미리보기는 홈 화면에서 한눈에 구분되게 BETA 아이콘·이름으로
    {
      name: 'preview-icons',
      transformIndexHtml: (html) =>
        process.env.VITE_PREVIEW === '1'
          ? html.replace(/(apple-touch-icon|icon-192)\.png/g, '$1-beta.png').replace('manifest.webmanifest', 'manifest-beta.webmanifest').replace('content="ST LOG"', 'content="ST LOG β"')
          : html,
    },
  ],
})
