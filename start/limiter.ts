/*
|--------------------------------------------------------------------------
| Rate Limiter definitions
|--------------------------------------------------------------------------
|
| Defines rate limiting rules for sensitive routes (login, register,
| password change, etc.) to prevent brute-force and abuse.
|
*/

import limiter from '@adonisjs/limiter/services/main'

/**
 * Login throttle: 5 requests per minute per IP.
 * Blocks for 5 minutes after exceeding the limit.
 */
export const loginThrottle = limiter.define('login', () => {
  return limiter.allowRequests(5).every('1 minute').blockFor('5 minutes')
})

/**
 * Register throttle: 3 requests per minute per IP.
 * Blocks for 10 minutes after exceeding the limit.
 */
export const registerThrottle = limiter.define('register', () => {
  return limiter.allowRequests(3).every('1 minute').blockFor('10 minutes')
})

/**
 * Password change throttle: 3 requests per minute per user.
 * Uses authenticated user ID as the key.
 */
export const passwordThrottle = limiter.define('password', (ctx) => {
  if (!ctx.auth?.user) {
    return limiter.allowRequests(3).every('1 minute')
  }
  return limiter
    .allowRequests(3)
    .every('1 minute')
    .blockFor('5 minutes')
    .usingKey(`user_${ctx.auth.user.id}`)
})

/**
 * 2FA challenge throttle: 5 requests per minute per pending user.
 * Keyed on the user whose password was verified (session `two_factor_pending`),
 * so a distributed attacker cannot multiply guesses across IPs.
 * Blocks for 15 minutes after exceeding the limit. Falls back to the IP key
 * when there is no pending user. Applied in addition to the per-IP loginThrottle.
 */
export const twoFactorThrottle = limiter.define('two_factor', (ctx) => {
  const pending = ctx.session?.get('two_factor_pending')
  const userId = pending && typeof pending === 'object' ? pending.userId : undefined
  if (typeof userId !== 'number') {
    return limiter.allowRequests(5).every('1 minute')
  }
  return limiter
    .allowRequests(5)
    .every('1 minute')
    .blockFor('15 minutes')
    .usingKey(`2fa_user_${userId}`)
})

/**
 * Admin 2FA reset throttle: 5 requests per minute per acting admin.
 * CLAUDE.md requires a rate limit on every auth-related endpoint; this one
 * also caps mass resets from a compromised admin session.
 * Blocks for 5 minutes after exceeding the limit. Falls back to the IP key
 * when there is no authenticated user.
 */
export const twoFactorResetThrottle = limiter.define('two_factor_reset', (ctx) => {
  if (!ctx.auth?.user) {
    return limiter.allowRequests(5).every('1 minute').blockFor('5 minutes')
  }
  return limiter
    .allowRequests(5)
    .every('1 minute')
    .blockFor('5 minutes')
    .usingKey(`admin_${ctx.auth.user.id}`)
})

/**
 * Page image uploads: 30 requests per minute per user (sharp decoding is
 * CPU-heavy). Falls back to the IP key when there is no authenticated user.
 */
export const pageImagesThrottle = limiter.define('page_images', (ctx) => {
  if (!ctx.auth?.user) {
    return limiter.allowRequests(30).every('1 minute')
  }
  return limiter.allowRequests(30).every('1 minute').usingKey(`user_${ctx.auth.user.id}`)
})

/**
 * Public contact form: 5 POSTs per 10 minutes per IP (default key), then
 * blocked for 15 minutes. Invalid and honeypot posts count too (values set in 03-02).
 * Behind a proxy without `trustProxy`, request.ip() may be the proxy IP and
 * this limit becomes site-wide (same as login/register).
 */
export const contactThrottle = limiter.define('contact', () => {
  return limiter.allowRequests(5).every('10 minutes').blockFor('15 minutes')
})
