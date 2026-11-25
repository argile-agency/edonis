import { test } from '@japa/runner'
import {
  isExternalUrl,
  isSafeImageSrc,
  isSafeLink,
  videoEmbed,
  vimeoEmbedUrl,
  youtubeEmbedUrl,
} from '../../inertia/lib/safe_url.js'

test.group('safe_url', () => {
  test('isSafeLink accepts http(s) and root-relative paths', ({ assert }) => {
    for (const url of ['https://x.org/a', 'http://x.org', '/aide']) {
      assert.isTrue(isSafeLink(url), url)
    }
  })

  test('isSafeLink rejects scripts, other schemes, protocol-relative and blanks', ({ assert }) => {
    for (const url of [
      'javascript:alert(1)',
      'JaVaScRiPt:alert(1)',
      'data:text/html,x',
      '//evil.example',
      '/\\evil.example',
      'mailto:a@b.c',
      '',
      null,
      undefined,
      '/a b',
    ]) {
      assert.isFalse(isSafeLink(url), String(url))
    }
  })

  test('isSafeImageSrc uses the same accepted set', ({ assert }) => {
    assert.isTrue(isSafeImageSrc('/uploads/logo.png'))
    assert.isFalse(isSafeImageSrc('javascript:x'))
  })

  test('isExternalUrl is true only for absolute http(s)', ({ assert }) => {
    assert.isTrue(isExternalUrl('https://x.org'))
    assert.isFalse(isExternalUrl('/aide'))
  })

  test('youtubeEmbedUrl maps every YouTube link shape to the embed URL', ({ assert }) => {
    for (const url of [
      'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
      'https://youtube.com/watch?v=dQw4w9WgXcQ&t=42',
      'https://m.youtube.com/watch?v=dQw4w9WgXcQ',
      'https://www.youtube.com/embed/dQw4w9WgXcQ',
      'https://www.youtube.com/shorts/dQw4w9WgXcQ',
      'https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ',
      'https://youtu.be/dQw4w9WgXcQ',
    ]) {
      assert.equal(youtubeEmbedUrl(url), 'https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ', url)
    }
  })

  test('youtubeEmbedUrl rejects hosts that only contain a YouTube name', ({ assert }) => {
    for (const url of [
      'https://evil.example/youtube.com/watch?v=dQw4w9WgXcQ',
      'https://youtube.com.evil.example/watch?v=dQw4w9WgXcQ',
      'https://evil.example/?u=youtu.be/dQw4w9WgXcQ',
      'https://notyoutube.com/watch?v=dQw4w9WgXcQ',
      'javascript:alert(1)//youtube.com',
      'https://www.youtube.com/watch?v="><script>',
      'https://www.youtube.com/',
      '',
      null,
    ]) {
      assert.isNull(youtubeEmbedUrl(url), String(url))
    }
  })

  test('vimeoEmbedUrl maps Vimeo links to the player URL, keeping the unlisted hash', ({
    assert,
  }) => {
    const cases: Array<[string, string]> = [
      ['https://vimeo.com/123456', 'https://player.vimeo.com/video/123456'],
      ['https://www.vimeo.com/123', 'https://player.vimeo.com/video/123'],
      ['https://vimeo.com/123456/abcdef12', 'https://player.vimeo.com/video/123456?h=abcdef12'],
      [
        'https://player.vimeo.com/video/123456?h=abcdef12',
        'https://player.vimeo.com/video/123456?h=abcdef12',
      ],
      ['https://player.vimeo.com/video/123456', 'https://player.vimeo.com/video/123456'],
    ]
    for (const [url, expected] of cases) assert.equal(vimeoEmbedUrl(url), expected, url)
  })

  test('vimeoEmbedUrl rejects other hosts, http and malformed ids', ({ assert }) => {
    for (const url of [
      'https://vimeo.com.evil.test/1',
      'https://evil.test/vimeo.com/1',
      'http://vimeo.com/123',
      'https://vimeo.com/abc',
      'https://player.vimeo.com/video/1?h="><script>',
      'javascript:alert(1)//vimeo.com/1',
      '',
      null,
    ]) {
      assert.isNull(vimeoEmbedUrl(url), String(url))
    }
  })

  test('videoEmbed output always matches the stored iframe src regex', ({ assert }) => {
    // Copy of VIDEO_SRC from the sanitizer (06-01).
    const VIDEO_SRC =
      /^https:\/\/www\.youtube-nocookie\.com\/embed\/[\w-]{11}$|^https:\/\/player\.vimeo\.com\/video\/\d+(\?h=[0-9a-f]+)?$/
    assert.deepEqual(videoEmbed('https://youtu.be/dQw4w9WgXcQ'), {
      provider: 'youtube',
      src: 'https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ',
    })
    assert.deepEqual(videoEmbed('https://vimeo.com/1/ab'), {
      provider: 'vimeo',
      src: 'https://player.vimeo.com/video/1?h=ab',
    })
    assert.isNull(videoEmbed('https://example.org/clip.mp4'))
    for (const url of [
      'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
      'https://vimeo.com/123456',
      'https://vimeo.com/123456/abcdef12',
      'https://player.vimeo.com/video/9?h=ff',
    ]) {
      assert.match(videoEmbed(url)!.src, VIDEO_SRC, url)
    }
  })
})
