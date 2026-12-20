import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig(({mode}) => {
  const {PORT = '5000'} = loadEnv(mode, '../../server', 'PORT')
  const proxy = { '/api': 'http://127.0.0.1:' + PORT }
  return {
    plugins: [react()],
    server: {proxy, strictPort: true},
    preview: {proxy, strictPort: true}
  }
})
