import {defineConfig} from 'vite'
export default defineConfig({
  cacheDir:'node_modules/.vite-terrain',publicDir:false,
  build:{outDir:'dist-terrain',rollupOptions:{input:'terrain.html'}}
})
