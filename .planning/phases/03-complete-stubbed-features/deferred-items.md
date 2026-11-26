# Phase 03 deferred items

## From 03-02

- **429 status page never renders for throttled requests.** `@adonisjs/limiter`'s `E_TOO_MANY_REQUESTS` is self-handling, so `HttpExceptionHandler.statusPages['429']` (`errors/too_many_requests`) is bypassed: every throttled route (login, register, 2FA, contact) answers a plain-text `Too many requests` body, even with `X-Inertia`. Found while writing `contact.spec.ts`; the plan expected the Inertia page. Fix in `app/exceptions/handler.ts` (catch the limiter error in `handle()` like the Bouncer 403) in a separate change, since it touches every throttle.
