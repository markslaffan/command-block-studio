import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import react from '@vitejs/plugin-react'
import { defineConfig, type Plugin } from 'vite'

type Browser = 'chrome' | 'firefox'

const browser = (process.env.BROWSER as Browser | undefined) ?? 'chrome'
if (browser !== 'chrome' && browser !== 'firefox') {
  throw new Error(`Unsupported BROWSER "${browser}". Use "chrome" or "firefox".`)
}

const outDir = process.env.OUT_DIR ?? (browser === 'chrome' ? 'dist' : `dist-${browser}`)
const root = process.cwd()

function readManifest(): string {
  return readFileSync(resolve(root, 'manifests', `${browser}.json`), 'utf8')
}

/**
 * Emits the browser-specific manifest into the build output and serves the same
 * file from the dev server so the project can be loaded as an unpacked extension.
 */
function extensionManifest(): Plugin {
  return {
    name: 'command-block-studio-manifest',
    configureServer(server) {
      server.middlewares.use('/manifest.json', (req, res, next) => {
        const suffix = req.url ?? ''
        if (suffix !== '' && suffix !== '/' && !suffix.startsWith('?')) return next()
        res.setHeader('Content-Type', 'application/json; charset=utf-8')
        res.end(readManifest())
      })
    },
    generateBundle() {
      this.emitFile({
        type: 'asset',
        fileName: 'manifest.json',
        source: readManifest(),
      })
    },
  }
}

export default defineConfig({
  plugins: [react(), extensionManifest()],
  build: {
    outDir,
    emptyOutDir: true,
    target: 'es2022',
    rollupOptions: {
      input: {
        background: resolve(root, 'src/background.ts'),
        popup: resolve(root, 'popup.html'),
        editor: resolve(root, 'editor.html'),
      },
      output: {
        entryFileNames: (chunk) =>
          chunk.name === 'background' ? 'background.js' : 'assets/[name]-[hash].js',
        chunkFileNames: 'assets/[name]-[hash].js',
        assetFileNames: 'assets/[name]-[hash][extname]',
      },
    },
  },
})
