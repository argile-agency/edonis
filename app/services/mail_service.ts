import nodemailer from 'nodemailer'
import type { SendMailOptions } from 'nodemailer'
import env from '#start/env'

type Transport = { sendMail(message: SendMailOptions): Promise<unknown> }

function fromEnv(): Transport | null {
  const host = env.get('SMTP_HOST')
  if (!host) return null
  const port = env.get('SMTP_PORT') ?? 587
  const user = env.get('SMTP_USERNAME')
  return nodemailer.createTransport({
    host,
    port,
    secure: port === 465,
    auth: user ? { user, pass: env.get('SMTP_PASSWORD') ?? '' } : undefined,
    // nodemailer defaults (120 s / 30 s / 600 s) would hold the request far too long
    connectionTimeout: 10_000,
    greetingTimeout: 10_000,
    socketTimeout: 15_000,
  })
}

/**
 * Outbound mail, configured from the optional SMTP_* env vars.
 * `transport` and `from` are null when not configured.
 * Test seam: specs replace BOTH statics and restore both in teardown.
 */
export default class MailService {
  static transport: Transport | null = fromEnv()
  static from: string | null = env.get('MAIL_FROM_ADDRESS') ?? env.get('SMTP_USERNAME') ?? null
}
