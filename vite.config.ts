import fs from 'node:fs'
import path from 'node:path'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig, type Plugin } from 'vite'

const { version } = JSON.parse(fs.readFileSync(path.resolve(import.meta.dirname, 'package.json'), 'utf8')) as { version: string }

// `version.json` beside the bundle: the render worker records which scene library it printed from
function versionFile(): Plugin {
  return {
    name: 'cinx-version-file',
    generateBundle() {
      this.emitFile({ type: 'asset', fileName: 'version.json', source: JSON.stringify({ version, builtAt: new Date().toISOString() }) })
    },
  }
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [tailwindcss(), react(), versionFile()],
  resolve: {
    alias: {
      '@': path.resolve(import.meta.dirname, './src'),
    },
  },
  build: {
    rollupOptions: {
      // print.html is the page the render worker prints to PDF: no auth, router or API
      input: {
        main: path.resolve(import.meta.dirname, 'index.html'),
        print: path.resolve(import.meta.dirname, 'print.html'),
      },
    },
  },
  server: {
    port: 5174,
    strictPort: true,
    // Playwright writes trace pages here while the tests run; watching them reloads the page under test
    watch: { ignored: ['**/e2e/.out/**'] },
  },
  preview: {
    port: 5174,
    strictPort: true,
  },
})
