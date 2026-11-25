// Pure rule behind useUnsavedGuard (unsaved_guard.ts), kept apart so unit tests need no DOM or Inertia types.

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
