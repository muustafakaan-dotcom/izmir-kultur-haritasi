import { defineConfig } from 'vite'

// Sürüm = commit kimliği: 4 saatte bir yapılan veri yayınları "yeni sürüm" sayılmaz.
const surum = process.env.GITHUB_SHA || 'yerel'

// GitHub Pages alt yolda yayınlar (kullanici.github.io/izmir-kultur-haritasi/); BASE ortam değişkeniyle verilir.
export default defineConfig({
  base: process.env.BASE || '/',
  build: { target: 'es2022' },
  define: { __SURUM__: JSON.stringify(surum) },
  plugins: [{
    name: 'surum-dosyasi',
    generateBundle() { this.emitFile({ type: 'asset', fileName: 'surum.json', source: JSON.stringify({ surum }) }) },
  }],
})
