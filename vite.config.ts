import { fileURLToPath, URL } from 'node:url'
import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import { viteSingleFile } from 'vite-plugin-singlefile'

// https://vite.dev/config/
export default defineConfig({
  plugins: [vue(), viteSingleFile()],
  // GitHub Pages 部署在 https://sogrey.github.io/Game-Math/ 子路径下
  // （单文件产物内联全部资源，此设置不影响 dist/index.html 双击离线使用）
  base: '/Game-Math/',
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
})
