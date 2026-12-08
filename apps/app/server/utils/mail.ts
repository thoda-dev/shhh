import nodemailer, { type Transporter } from 'nodemailer'
import type { MailTransport } from './post-quantum'

export interface MailMessage {
  to: string
  subject: string
  html: string
  text: string
}

export interface MailDriver {
  send(message: MailMessage): Promise<void>
  /** One outcome per message, in order: one failed address must not hide that the others went out. */
  sendEach(messages: MailMessage[]): Promise<PromiseSettledResult<void>[]>
}

export type MailProvider = 'resend' | 'smtp' | 'none'

/**
 * Provider and credentials come from the environment, never `app_settings`: no credential in the database.
 * Switching provider is a redeploy, not a runtime toggle from the dashboard.
 */
function readProvider(): MailProvider {
  const raw = (process.env.MAIL_PROVIDER ?? 'none').trim().toLowerCase()
  if (raw === 'resend' || raw === 'smtp' || raw === 'none') return raw
  throw new Error(`MAIL_PROVIDER must be one of 'resend' | 'smtp' | 'none', got '${raw}'`)
}

function requireEnv(name: string): string {
  const value = process.env[name]
  if (!value) {
    throw new Error(`${name} is required when MAIL_PROVIDER is '${readProvider()}'`)
  }
  return value
}

/**
 * Explicit no-op driver — running without mail is a supported configuration, not an error state.
 * Callers ask `isMailEnabled()` rather than catching.
 */
class NoneDriver implements MailDriver {
  async send() {}
  async sendEach(messages: MailMessage[]) {
    return messages.map(() => ({ status: 'fulfilled' as const, value: undefined }))
  }
}

/**
 * Resend over its REST API rather than the npm package: one POST isn't worth another dependency.
 */
class ResendDriver implements MailDriver {
  constructor(private readonly apiKey: string, private readonly from: string) {}

  private body(message: MailMessage) {
    return { from: this.from, to: [message.to], subject: message.subject, html: message.html, text: message.text }
  }

  async send(message: MailMessage) {
    await $fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${this.apiKey}` },
      body: this.body(message)
    })
  }

  // The batch endpoint takes up to 100 messages per call and accepts or rejects them together.
  async sendEach(messages: MailMessage[]) {
    const results: PromiseSettledResult<void>[] = []
    for (let i = 0; i < messages.length; i += 100) {
      const chunk = messages.slice(i, i + 100)
      try {
        await $fetch('https://api.resend.com/emails/batch', {
          method: 'POST',
          headers: { Authorization: `Bearer ${this.apiKey}` },
          body: chunk.map(message => this.body(message))
        })
        results.push(...chunk.map(() => ({ status: 'fulfilled' as const, value: undefined })))
      } catch (reason) {
        results.push(...chunk.map(() => ({ status: 'rejected' as const, reason })))
      }
    }
    return results
  }
}

class SmtpDriver implements MailDriver {
  constructor(private readonly transporter: Transporter, private readonly from: string) {}

  async send(message: MailMessage) {
    // nodemailer builds the multipart/alternative itself from `html` + `text` — nothing to assemble.
    await this.transporter.sendMail({
      from: this.from,
      to: message.to,
      subject: message.subject,
      html: message.html,
      text: message.text
    })
  }

  // One after the other rather than in parallel, so a relay is never hit with a burst of connections.
  async sendEach(messages: MailMessage[]) {
    const results: PromiseSettledResult<void>[] = []
    for (const message of messages) {
      try {
        results.push({ status: 'fulfilled', value: await this.send(message) })
      } catch (reason) {
        results.push({ status: 'rejected', reason })
      }
    }
    return results
  }
}

function smtpPort() {
  const port = Number(process.env.MAIL_SMTP_PORT ?? 587)
  if (!Number.isInteger(port) || port <= 0) {
    throw new Error(`MAIL_SMTP_PORT must be a positive integer, got '${process.env.MAIL_SMTP_PORT}'`)
  }
  return port
}

function createDriver(provider: MailProvider): MailDriver {
  if (provider === 'none') return new NoneDriver()

  const from = requireEnv('MAIL_FROM')

  if (provider === 'resend') {
    return new ResendDriver(requireEnv('RESEND_API_KEY'), from)
  }

  const user = process.env.MAIL_SMTP_USER
  const pass = process.env.MAIL_SMTP_PASS

  return new SmtpDriver(
    nodemailer.createTransport({
      host: requireEnv('MAIL_SMTP_HOST'),
      port: smtpPort(),
      secure: process.env.MAIL_SMTP_SECURE === 'true',
      // Local relays often take no credentials at all; `auth: { user: undefined }` would make nodemailer attempt AUTH and fail.
      auth: user && pass ? { user, pass } : undefined
    }),
    from
  )
}

let cached: { provider: MailProvider, driver: MailDriver } | null = null

function resolve() {
  if (!cached) {
    const provider = readProvider()
    cached = { provider, driver: createDriver(provider) }
  }
  return cached
}

export function getMailProvider(): MailProvider {
  return resolve().provider
}

/** The first network hop a message takes, for the post-quantum check to probe. */
export function getMailTransport(): MailTransport {
  const provider = getMailProvider()
  if (provider === 'none') return { kind: 'none' }
  if (provider === 'resend') return { kind: 'https', host: 'api.resend.com', port: 443 }
  return { kind: 'smtp', host: requireEnv('MAIL_SMTP_HOST'), port: smtpPort(), secure: process.env.MAIL_SMTP_SECURE === 'true' }
}

export function isMailEnabled(): boolean {
  return resolve().provider !== 'none'
}

/**
 * Reports success as a boolean rather than throwing: a bounced recipient must not roll back an account creation.
 * The error is logged, the address is not, to keep mail logs free of PII.
 */
export async function sendMail(message: MailMessage): Promise<boolean> {
  const { provider, driver } = resolve()
  if (provider === 'none') return false

  try {
    await driver.send(message)
    return true
  } catch (error) {
    console.error(`[mail] delivery failed via '${provider}':`, error instanceof Error ? error.message : error)
    return false
  }
}

/**
 * One message per recipient, each alone in `To`: nobody sees another address, and nobody gets a copy they did not ask for.
 * Same contract as `sendMail`, one boolean per message; a single line is logged for all the failures.
 */
export async function sendMailEach(messages: MailMessage[]): Promise<boolean[]> {
  const { provider, driver } = resolve()
  if (provider === 'none') return messages.map(() => false)

  const results = await driver.sendEach(messages)
  const failures = results.filter(result => result.status === 'rejected')
  if (failures.length) {
    const error = failures[0]!.reason
    console.error(`[mail] ${failures.length} of ${messages.length} deliveries failed via '${provider}':`, error instanceof Error ? error.message : error)
  }
  return results.map(result => result.status === 'fulfilled')
}
