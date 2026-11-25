import { useCallback, useEffect, useRef } from 'react'
import { router } from '@inertiajs/react'

// UI-SPEC S4: a new string, LEAVE_PROMPT (builder_save_queue) is about pending saves.
export const UNSAVED_PROMPT =
  'Vous avez des modifications non enregistrées. Quitter sans enregistrer ?'

/**
 * Whether an Inertia visit leaves the page while edits are unsaved. Same rule as the
 * useSaveQueue guard: GETs to another URL, plus POST /edit-mode, which unmounts the
 * editor (research Pitfall 8). Prefetches and other posts (saves use fetch) pass.
 */
export function shouldGuardVisit(
  visit: { method: string; url: string | URL; prefetch?: boolean },
  currentUrl: string,
  dirty: boolean
): boolean {
  if (!dirty || visit.prefetch) return false
  const url = new URL(visit.url, 'http://x')
  if (visit.method.toLowerCase() !== 'get') return url.pathname === '/edit-mode'
  const current = new URL(currentUrl, 'http://x')
  return url.pathname + url.search !== current.pathname + current.search
}

/**
 * Asks before leaving with unsaved edits (Inertia visits and tab close/reload).
 * disarm() turns it off until dirty changes again: call it right
 * before navigating after a successful save (S3).
 */
export function useUnsavedGuard(dirty: boolean): { disarm(): void } {
  // A ref, not state: disarm() then router.visit() in the same tick must not prompt.
  const disarmed = useRef(false)

  useEffect(() => {
    disarmed.current = false
    if (!dirty) return
    const onBeforeUnload = (event: BeforeUnloadEvent) => {
      if (disarmed.current) return
      event.preventDefault()
      event.returnValue = ''
    }
    window.addEventListener('beforeunload', onBeforeUnload)
    // Returning false from a 'before' listener cancels the visit (Inertia 2).
    const removeBefore = router.on('before', (event) => {
      const here = window.location.pathname + window.location.search
      if (disarmed.current || !shouldGuardVisit(event.detail.visit, here, true)) return
      if (!window.confirm(UNSAVED_PROMPT)) {
        return false
      }
    })
    return () => {
      window.removeEventListener('beforeunload', onBeforeUnload)
      removeBefore()
    }
  }, [dirty])

  return {
    disarm: useCallback(() => {
      disarmed.current = true
    }, []),
  }
}
