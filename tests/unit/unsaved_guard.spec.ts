import { test } from '@japa/runner'
// The pure rule only: unsaved_guard.ts pulls in React and Inertia (browser types).
import { shouldGuardVisit } from '../../inertia/lib/leave_guard.js'

const here = '/courses/1/learn?content=2'

test.group('shouldGuardVisit', () => {
  test('GET to another URL with unsaved edits is guarded', ({ assert }) => {
    assert.isTrue(
      shouldGuardVisit({ method: 'get', url: '/courses/1', prefetch: false }, here, true)
    )
    assert.isTrue(
      shouldGuardVisit(
        { method: 'get', url: new URL('http://h/courses/1/learn?content=3') },
        here,
        true
      )
    )
  })

  test('same URL, prefetch and clean state pass', ({ assert }) => {
    assert.isFalse(shouldGuardVisit({ method: 'get', url: here }, here, true))
    assert.isFalse(
      shouldGuardVisit({ method: 'get', url: '/courses/1', prefetch: true }, here, true)
    )
    assert.isFalse(shouldGuardVisit({ method: 'get', url: '/courses/1' }, here, false))
  })

  test('POST /edit-mode is guarded, other writes pass', ({ assert }) => {
    assert.isTrue(shouldGuardVisit({ method: 'post', url: '/edit-mode' }, here, true))
    assert.isFalse(shouldGuardVisit({ method: 'post', url: '/edit-mode' }, here, false))
    assert.isFalse(shouldGuardVisit({ method: 'post', url: '/courses/1/contents' }, here, true))
    assert.isFalse(shouldGuardVisit({ method: 'put', url: '/courses/1/contents/2' }, here, true))
  })
})
