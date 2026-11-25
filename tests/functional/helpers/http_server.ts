import { createServer, type Server } from 'node:http'
import type { AddressInfo } from 'node:net'
import sharp from 'sharp'

export interface TestHttpServer {
  port: number
  close: () => Promise<void>
}

/**
 * Local HTTP server for remote-image tests (127.0.0.1, ephemeral port). The real
 * SSRF guard blocks it, so tests reach it through an injected permissive lookup.
 */
export async function startImageServer(): Promise<TestHttpServer> {
  const png = await sharp({ create: { width: 30, height: 20, channels: 3, background: '#09c' } })
    .png()
    .toBuffer()
  const timers = new Set<NodeJS.Timeout>()

  const server: Server = createServer((req, res) => {
    const url = new URL(req.url ?? '/', 'http://local')
    switch (url.pathname) {
      case '/image.png':
        res.writeHead(200, { 'content-type': 'image/png', 'content-length': png.length })
        return res.end(png)
      case '/svg':
        return res
          .writeHead(200, { 'content-type': 'image/svg+xml' })
          .end('<svg xmlns="http://www.w3.org/2000/svg" width="10" height="10"></svg>')
      case '/redirect':
        return res.writeHead(302, { location: url.searchParams.get('to') ?? '/' }).end()
      case '/loop':
        return res.writeHead(302, { location: '/loop' }).end()
      case '/big': {
        // Chunked, no content-length: 64 KB chunks until the client gives up
        res.writeHead(200, { 'content-type': 'image/png' })
        const chunk = Buffer.alloc(64 * 1024, 1)
        let sent = 0
        const pump = () => {
          while (sent++ < 200 && !res.destroyed) {
            if (!res.write(chunk)) return res.once('drain', pump)
          }
          res.end()
        }
        return pump()
      }
      case '/declared-big':
        res.writeHead(200, { 'content-type': 'image/png', 'content-length': 1_000_000_000 })
        return res.write(Buffer.alloc(1024))
      case '/slow': {
        res.writeHead(200, { 'content-type': 'image/png' })
        const timer = setInterval(() => res.write(Buffer.alloc(1)), 200)
        timers.add(timer)
        res.on('close', () => clearInterval(timer))
        return
      }
      case '/text':
        return res.writeHead(200, { 'content-type': 'text/plain' }).end('hello, not an image')
      default:
        return res.writeHead(404).end('not found')
    }
  })

  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve))
  return {
    port: (server.address() as AddressInfo).port,
    close: () =>
      new Promise((resolve) => {
        timers.forEach(clearInterval)
        server.closeAllConnections()
        server.close(() => resolve())
      }),
  }
}

/** Lookup answering 127.0.0.1 for any host (bypasses the guard: tests only). */
export const permissiveLookup = ((_host: string, options: any, callback: any) =>
  options?.all
    ? callback(null, [{ address: '127.0.0.1', family: 4 }])
    : callback(null, '127.0.0.1', 4)) as any
