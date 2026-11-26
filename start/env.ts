/*
|--------------------------------------------------------------------------
| Environment variables service
|--------------------------------------------------------------------------
|
| The `Env.create` method creates an instance of the Env service. The
| service validates the environment variables and also cast values
| to JavaScript data types.
|
*/

import { Env } from '@adonisjs/core/env'

export default await Env.create(new URL('../', import.meta.url), {
  NODE_ENV: Env.schema.enum(['development', 'production', 'test'] as const),
  PORT: Env.schema.number(),
  APP_KEY: Env.schema.string(),
  HOST: Env.schema.string({ format: 'host' }),
  LOG_LEVEL: Env.schema.string(),

  /*
  |----------------------------------------------------------
  | Variables for configuring session package
  |----------------------------------------------------------
  */
  SESSION_DRIVER: Env.schema.enum(['cookie', 'memory'] as const),

  /*
  |----------------------------------------------------------
  | Variables for configuring database connection
  |----------------------------------------------------------
  */
  DB_CONNECTION: Env.schema.enum(['postgres', 'mysql', 'sqlite'] as const),
  DB_HOST: Env.schema.string.optional(),
  DB_PORT: Env.schema.number.optional(),
  DB_USER: Env.schema.string.optional(),
  DB_PASSWORD: Env.schema.string.optional(),
  DB_DATABASE: Env.schema.string.optional(),
  DB_FILENAME: Env.schema.string.optional(),

  /*
  |----------------------------------------------------------
  | Variables for configuring CORS
  |----------------------------------------------------------
  */
  CORS_ORIGIN: Env.schema.string.optional(),

  /*
  |----------------------------------------------------------
  | Variables for configuring ally package
  |----------------------------------------------------------
  */
  GOOGLE_CLIENT_ID: Env.schema.string.optional(),
  GOOGLE_CLIENT_SECRET: Env.schema.string.optional(),
  GITHUB_CLIENT_ID: Env.schema.string.optional(),
  GITHUB_CLIENT_SECRET: Env.schema.string.optional(),

  /*
  |----------------------------------------------------------
  | Variables for configuring terms version (GDPR re-consent)
  |----------------------------------------------------------
  */
  TERMS_VERSION: Env.schema.string.optional(),

  /*
  |----------------------------------------------------------
  | PII decryption failure mode
  |----------------------------------------------------------
  |
  | true: an encrypted PII cell that cannot be decrypted raises
  | DecryptionException (500 page).
  | unset/false (default): the failure is logged and the field
  | reads as null. The raw value is never returned in either mode.
  |
  | Enable per environment only after `node ace pii:scan` reports
  | no undecryptable rows there.
  */
  PII_DECRYPT_STRICT: Env.schema.boolean.optional(),

  /*
  |----------------------------------------------------------
  | Course content file storage root (absolute, or relative to
  | the project root). Defaults to <project>/storage/content_files.
  | Set it to a persistent location in production.
  |----------------------------------------------------------
  */
  CONTENT_STORAGE_PATH: Env.schema.string.optional(),

  /*
  |----------------------------------------------------------
  | Variables for outbound e-mail (contact form notification)
  |----------------------------------------------------------
  |
  | All optional: without SMTP_HOST, contact messages are stored
  | but no notification is sent.
  */
  SMTP_HOST: Env.schema.string.optional(),
  SMTP_PORT: Env.schema.number.optional(),
  SMTP_USERNAME: Env.schema.string.optional(),
  SMTP_PASSWORD: Env.schema.string.optional(),
  MAIL_FROM_ADDRESS: Env.schema.string.optional(),
})
