import { test } from '@japa/runner'
import { access, readFile, readdir, unlink } from 'node:fs/promises'
import app from '@adonisjs/core/services/app'
import sharp from 'sharp'
import {
  guardedLookup,
  isBlockedAddress,
  safeFetchToFile,
  SafeFetchError,
  type SafeFetchOptions,
} from '../../app/helpers/safe_fetch.js'
import { permissiveLookup, startImageServer, type TestHttpServer } from './helpers/http_server.js'

async function expectCode(
  promise: Promise<unknown>,
  code: string,
  assert: any
): Promise<SafeFetchError> {
  try {
    await promise
  } catch (error) {
    assert.instanceOf(error, SafeFetchError)
    assert.equal((error as SafeFetchError).code, code)
    return error as SafeFetchError
  }
  assert.fail(`expected SafeFetchError(${code})`)
  throw new Error('unreachable')
}

async function downloads() {
  const names = await readdir(app.tmpPath('page-images')).catch(() => [] as string[])
  return names.filter((name) => name.endsWith('.download'))
}

test.group('safeFetchToFile - real guard', () => {
  test('refuses internal literal addresses without connecting', async ({ assert }) => {
    // The resolver must never be called for literals
    const resolve = () => assert.fail('lookup called')
    for (const url of [
      'http://127.0.0.1/',
      'http://[::1]/',
      'http://[::ffff:127.0.0.1]/',
      'http://2130706433/',
      'http://0x7f.1/',
      'http://169.254.169.254/latest/meta-data/',
      'http://10.0.0.1/',
      'http://100.64.0.1/',
      'http://[fd00::1]/',
      'http://[fe80::1]/',
      'http://[64:ff9b::7f00:1]/',
      'https://192.168.1.1/',
    ]) {
      await expectCode(
        safeFetchToFile(url, { maxBytes: 1000, resolve: resolve as any }),
        'E_SSRF',
        assert
      )
    }
  })

  test('refuses other schemes, credentials and ports', async ({ assert }) => {
    for (const url of [
      'ftp://example.com/a.png',
      'file:///etc/passwd',
      'http://user:pw@example.com/a.png',
      'http://example.com:8080/a.png',
      'not a url',
    ]) {
      await expectCode(safeFetchToFile(url, { maxBytes: 1000 }), 'E_INVALID', assert)
    }
  })

  test('refuses a hostname resolving to a blocked address (check inside lookup)', async ({
    assert,
  }) => {
    for (const address of ['10.1.2.3', '127.0.0.1', '::ffff:169.254.169.254', 'fd12::1']) {
      const resolve: SafeFetchOptions['resolve'] = (_host, _opts, cb) =>
        cb(null, [
          { address: '93.184.216.34', family: 4 },
          { address, family: address.includes(':') ? 6 : 4 },
        ])
      await expectCode(
        safeFetchToFile('http://images.example.test/a.png', { maxBytes: 1000, resolve }),
        'E_SSRF',
        assert
      )
    }
  })

  test('guardedLookup passes public answers through', async ({ assert }) => {
    const lookup = guardedLookup((_host, _opts, cb) =>
      cb(null, [{ address: '93.184.216.34', family: 4 }])
    )
    const single = await new Promise<[unknown, unknown]>((resolve) =>
      lookup('example.test', {}, (err, address) => resolve([err, address]))
    )
    assert.deepEqual(single, [null, '93.184.216.34'])
    const all = await new Promise<[unknown, unknown]>((resolve) =>
      lookup('example.test', { all: true }, (err, addresses) => resolve([err, addresses]))
    )
    assert.deepEqual(all, [null, [{ address: '93.184.216.34', family: 4 }]])
  })

  test('isBlockedAddress covers the block list', ({ assert }) => {
    for (const ip of [
      '0.0.0.0',
      '172.31.0.1',
      '192.0.0.8',
      '198.19.0.1',
      '224.0.0.1',
      '255.255.255.255',
      '::',
      'ff02::1',
      '2002::1',
      'nonsense',
    ]) {
      assert.isTrue(isBlockedAddress(ip), ip)
    }
    for (const ip of ['93.184.216.34', '8.8.8.8', '2606:4700::1111']) {
      assert.isFalse(isBlockedAddress(ip), ip)
    }
  })
})

test.group('safeFetchToFile - local server', (group) => {
  let server: TestHttpServer
  let base: string
  group.setup(async () => {
    server = await startImageServer()
    base = `http://images.test:${server.port}`
    return () => server.close()
  })
  const opts = (extra: Partial<SafeFetchOptions> = {}): SafeFetchOptions => ({
    maxBytes: 100 * 1024,
    lookup: permissiveLookup,
    allowedPorts: [server.port],
    ...extra,
  })

  test('downloads an image to a tmp file', async ({ assert }) => {
    const { path, bytes } = await safeFetchToFile(`${base}/image.png`, opts())
    const meta = await sharp(await readFile(path)).metadata()
    await unlink(path)
    assert.equal(meta.format, 'png')
    assert.isAbove(bytes, 0)
  })

  test('follows a relative redirect', async ({ assert }) => {
    const { path } = await safeFetchToFile(`${base}/redirect?to=/image.png`, opts())
    await unlink(path)
    assert.isString(path)
  })

  test('re-checks every hop: redirect to the metadata address', async ({ assert }) => {
    await expectCode(
      safeFetchToFile(
        `${base}/redirect?to=${encodeURIComponent('http://169.254.169.254/latest/')}`,
        opts({ allowedPorts: [server.port, 80] })
      ),
      'E_SSRF',
      assert
    )
  })

  test('redirect to another scheme is invalid', async ({ assert }) => {
    await expectCode(
      safeFetchToFile(`${base}/redirect?to=${encodeURIComponent('file:///etc/passwd')}`, opts()),
      'E_INVALID',
      assert
    )
  })

  test('stops after 3 redirects', async ({ assert }) => {
    await expectCode(safeFetchToFile(`${base}/loop`, opts()), 'E_REDIRECTS', assert)
  })

  test('refuses a declared length above the cap before reading', async ({ assert }) => {
    const error = await expectCode(
      safeFetchToFile(`${base}/declared-big`, opts()),
      'E_TOO_LARGE',
      assert
    )
    assert.equal(error.bytes, 1_000_000_000)
  })

  test('stops a chunked body at the cap and removes the partial file', async ({ assert }) => {
    const before = await downloads()
    const error = await expectCode(safeFetchToFile(`${base}/big`, opts()), 'E_TOO_LARGE', assert)
    assert.isAbove(error.bytes!, 100 * 1024)
    assert.deepEqual(await downloads(), before)
  })

  test('times out a slow body', async ({ assert }) => {
    const started = Date.now()
    await expectCode(safeFetchToFile(`${base}/slow`, opts({ timeoutMs: 600 })), 'E_TIMEOUT', assert)
    assert.isBelow(Date.now() - started, 1600)
  })

  test('reports the HTTP status', async ({ assert }) => {
    const error = await expectCode(safeFetchToFile(`${base}/404`, opts()), 'E_HTTP', assert)
    assert.equal(error.status, 404)
  })

  test('a non-image body is downloaded as is (the caller sniffs it)', async ({ assert }) => {
    const { path } = await safeFetchToFile(`${base}/text`, opts())
    assert.equal(await readFile(path, 'utf8'), 'hello, not an image')
    await unlink(path)
    await assert.rejects(() => access(path))
  })
})
