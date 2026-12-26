import http from 'node:http'
import { resolve } from 'node:path'
import { readFile } from 'node:fs/promises'

export const entry = resolve(process.env.ABYSS_BUILD || 'dist', 'index.html')

// Serving just the entry document keeps private captures and local files separate.
export function hostEntry(host = '127.0.0.1', port = 0) {
  const server = http.createServer(async (req, res) => {
    const path = req.url.split('?')[0]
    if ((req.method !== 'GET' && req.method !== 'HEAD') || (path !== '/' && path !== '/index.html')) {
      res.writeHead(404)
      res.end()
      return
    }
    try {
      const html = await readFile(entry)
      res.writeHead(200, {
        'content-type': 'text/html; charset=utf-8',
        'content-length': html.length,
        'cache-control': 'no-cache',
      })
      res.end(req.method === 'HEAD' ? undefined : html)
    } catch {
      res.writeHead(503)
      res.end('Run npm run build first.')
    }
  })
  return new Promise((resolve, reject) => {
    server.once('error', reject)
    server.listen(port, host, () =>
      resolve({ server, url: 'http://' + host + ':' + server.address().port + '/' })
    )
  })
}
