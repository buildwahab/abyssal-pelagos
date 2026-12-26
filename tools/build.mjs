// Produce one offline document. No runtime requests, no service worker, no CDN.
import { build } from 'esbuild'
import { readFile, writeFile, mkdir, rename } from 'node:fs/promises'
import { join } from 'node:path'
const result = await build({
  entryPoints: ['src/main.js'],
  bundle: true,
  minify: true,
  write: false,
  format: 'iife',
  target: ['es2022'],
  legalComments: 'inline',
  charset: 'utf8',
  loader: { '.rgba': 'binary', '.glsl': 'text', '.webp': 'dataurl', '.woff2': 'dataurl', '.png': 'dataurl' },
})
const source = await readFile('src/page.html', 'utf8')
const style = await readFile('src/style.css', 'utf8')
const license = await readFile('node_modules/three/LICENSE', 'utf8')
const html = source
  .replace('/*style*/', () => style)
  .replace('/*code*/', () => result.outputFiles[0].text.replace(/<\/script/gi, '<\\/script'))
  .replace('<!--licenses-->', () => '<!--\n' + license + '\n-->')
const dir = process.env.ABYSS_BUILD || 'dist'
await mkdir(dir, { recursive: true })
const filename = join(dir, 'index.html')
const temp = filename + '.' + process.pid + '.tmp'
await writeFile(temp, html)
await rename(temp, filename)
console.log(filename + '  ' + (Buffer.byteLength(html) / 1024).toFixed(1) + ' KiB')
