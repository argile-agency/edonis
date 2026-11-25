import { lookup as dnsLookup, type LookupAddress } from 'node:dns'
import { mkdir, open, unlink } from 'node:fs/promises'
import http, { type IncomingMessage } from 'node:http'
import https from 'node:https'
import { BlockList, isIP, type LookupFunction } from 'node:net'
import { join } from 'node:path'
import { cuid } from '@adonisjs/core/helpers'
import app from '@adonisjs/core/services/app'

/**
 * SSRF-safe download of a remote file (research Pattern 7, threat T6/T7).
 * No dependency: node:http(s) + net.BlockList.
 */

export type SafeFetchErrorCode =
  'E_INVALID' | 'E_SSRF' | 'E_TIMEOUT' | 'E_TOO_LARGE' | 'E_HTTP' | 'E_REDIRECTS'

export class SafeFetchError extends Error {
  constructor(
    readonly code: SafeFetchErrorCode,
    readonly extra: { status?: number; bytes?: number } = {}
  ) {
    super(`Remote fetch refused: ${code}`)
  }
  get status() {
    return this.extra.status
  }
  get bytes() {
    return this.extra.bytes
  }
}

const blocked = new BlockList()
for (const [net, prefix] of [
  ['0.0.0.0', 8],
  ['10.0.0.0', 8],
  ['100.64.0.0', 10],
  ['127.0.0.0', 8],
  ['169.254.0.0', 16],
  ['172.16.0.0', 12],
  ['192.0.0.0', 24],
  ['192.168.0.0', 16],
  ['198.18.0.0', 15],
  ['224.0.0.0', 4],
  ['240.0.0.0', 4],
] as const) {
  blocked.addSubnet(net, prefix, 'ipv4')
}
for (const [net, prefix] of [
  ['::', 128],
  ['::1', 128],
  ['fc00::', 7],
  ['fe80::', 10],
  ['ff00::', 8],
  ['64:ff9b::', 96],
  ['2002::', 16],
] as const) {
  // IPv4-mapped ::ffff:a.b.c.d is also matched against the v4 rules by BlockList
  blocked.addSubnet(net, prefix, 'ipv6')
}

/** True for loopback, private, link-local, CGNAT, multicast, NAT64, 6to4… (not routable to the public internet). */
export function isBlockedAddress(ip: string): boolean {
  const family = isIP(ip)
  if (family === 0) return true
  return blocked.check(ip, family === 6 ? 'ipv6' : 'ipv4')
}

type Resolver = (
  host: string,
  options: { all: true; family?: number },
  callback: (error: NodeJS.ErrnoException | null, addresses: LookupAddress[]) => void
) => void

/**
 * `lookup` for http.get that refuses the connection when ANY resolved address is
 * blocked. The check runs on the addresses actually used to connect (no TOCTOU).
 */
export function guardedLookup(
  resolve: Resolver = dnsLookup as unknown as Resolver
): LookupFunction {
  return (host, options, callback) => {
    resolve(
      host,
      { family: options.family as number | undefined, all: true },
      (error, addresses) => {
        if (error) return callback(error, '', 4)
        if (addresses.length === 0 || addresses.some((a) => isBlockedAddress(a.address))) {
          return callback(Object.assign(new Error('Blocked address'), { code: 'E_SSRF' }), '', 4)
        }
        // LookupFunction types only the single-address callback; net calls it with all: true too
        type AllCallback = (error: null, addresses: LookupAddress[]) => void
        if (options.all) return (callback as unknown as AllCallback)(null, addresses)
        callback(null, addresses[0].address, addresses[0].family)
      }
    )
  }
}

export interface SafeFetchOptions {
  maxBytes: number
  timeoutMs?: number
  maxRedirects?: number
  lookup?: LookupFunction
  /** DNS resolver behind the default guarded lookup (tests inject answers) */
  resolve?: Resolver
  /** Destination ports allowed; tests only widen it to reach their local server */
  allowedPorts?: number[]
}

/** Test-only override (functional tests of the import route point it at a local server). */
export const safeFetchOverrides: Partial<SafeFetchOptions> = {}

const REDIRECTS = new Set([301, 302, 303, 307, 308])

function checkUrl(url: URL, allowedPorts: number[]) {
  if (url.protocol !== 'http:' && url.protocol !== 'https:') throw new SafeFetchError('E_INVALID')
  if (url.username || url.password) throw new SafeFetchError('E_INVALID')
  const port = Number(url.port || (url.protocol === 'https:' ? 443 : 80))
  if (!allowedPorts.includes(port)) throw new SafeFetchError('E_INVALID')
  // IP literals never reach `lookup`: check them here
  const host = url.hostname.replace(/^\[|\]$/g, '')
  if (isIP(host) && isBlockedAddress(host)) throw new SafeFetchError('E_SSRF')
}

function get(url: URL, lookup: LookupFunction, signal: AbortSignal): Promise<IncomingMessage> {
  return new Promise((resolve, reject) => {
    const client = url.protocol === 'https:' ? https : http
    const request = client.get(
      url,
      {
        lookup,
        signal,
        agent: false,
        headers: { 'accept': 'image/*', 'user-agent': 'Edonis-LMS' },
      },
      resolve
    )
    request.on('error', reject)
  })
}

/**
 * Download `rawUrl` into the app tmp dir, following at most `maxRedirects`
 * redirects, within `timeoutMs` in total and `maxBytes`. The Content-Type is
 * ignored: the caller sniffs the bytes (sharp). The caller deletes `path`.
 */
export async function safeFetchToFile(
  rawUrl: string,
  options: SafeFetchOptions
): Promise<{ path: string; bytes: number }> {
  const {
    maxBytes,
    timeoutMs = 10_000,
    maxRedirects = 3,
    resolve,
    allowedPorts = [80, 443],
  } = { ...safeFetchOverrides, ...options }
  const lookup = options.lookup ?? safeFetchOverrides.lookup ?? guardedLookup(resolve)
  const signal = AbortSignal.timeout(timeoutMs)

  let url: URL
  try {
    url = new URL(rawUrl)
  } catch {
    throw new SafeFetchError('E_INVALID')
  }

  const dir = app.tmpPath('page-images')
  await mkdir(dir, { recursive: true })
  const path = join(dir, `${cuid()}.download`)
  let response: IncomingMessage | undefined

  try {
    for (let hop = 0; ; hop++) {
      checkUrl(url, allowedPorts)
      response = await get(url, lookup, signal)
      const status = response.statusCode ?? 0
      if (!REDIRECTS.has(status)) break
      response.resume()
      if (hop >= maxRedirects) throw new SafeFetchError('E_REDIRECTS')
      const location = response.headers.location
      if (!location) throw new SafeFetchError('E_HTTP', { status })
      try {
        url = new URL(location, url)
      } catch {
        throw new SafeFetchError('E_INVALID')
      }
    }

    const status = response.statusCode ?? 0
    if (status < 200 || status > 299) {
      response.resume()
      throw new SafeFetchError('E_HTTP', { status })
    }
    const declared = Number(response.headers['content-length'])
    if (Number.isFinite(declared) && declared > maxBytes) {
      throw new SafeFetchError('E_TOO_LARGE', { bytes: declared })
    }

    let bytes = 0
    const file = await open(path, 'w')
    try {
      for await (const chunk of response) {
        bytes += chunk.length
        if (bytes > maxBytes) throw new SafeFetchError('E_TOO_LARGE', { bytes })
        await file.write(chunk)
      }
    } finally {
      await file.close()
    }
    return { path, bytes }
  } catch (error) {
    response?.destroy()
    await unlink(path).catch(() => {})
    if (error instanceof SafeFetchError) throw error
    if (signal.aborted) throw new SafeFetchError('E_TIMEOUT')
    if ((error as NodeJS.ErrnoException)?.code === 'E_SSRF') throw new SafeFetchError('E_SSRF')
    // DNS failure, refused connection, TLS error…: unreachable, no HTTP status
    throw new SafeFetchError('E_HTTP')
  }
}
