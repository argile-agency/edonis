import { test } from '@japa/runner'

// The CSP is the backstop behind videoEmbed(): only the two player hosts may be framed,
// and img-src stays first-party (no third-party image tracking).
test.group('CSP for video embeds', () => {
  test('frame-src allows exactly YouTube nocookie and the Vimeo player', async ({
    client,
    assert,
  }) => {
    // redirects(0): the redirect carries the header without rendering the Vite-built layout.
    const response = await client.get('/dashboard').redirects(0)
    const csp = response.header('content-security-policy') as string

    assert.include(csp, 'frame-src https://www.youtube-nocookie.com https://player.vimeo.com;')
    assert.match(csp, /(^|;)\s*img-src 'self' data: blob:(;|$)/)
  })
})
