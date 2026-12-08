import net from 'node:net'
import tls from 'node:tls'

// What current Chrome, Edge, Firefox and Safari offer: a hybrid no browser sends would pass here and still leave visitors on a classical group.
export const BROWSER_GROUPS = 'X25519MLKEM768:X25519:P-256:P-384'
const PROBE_TIMEOUT = 5000

export type CheckStatus = 'pass' | 'fail' | 'error' | 'skipped'

export interface PostQuantumCheck {
  id: 'encryption' | 'publicTls' | 'mailTls'
  status: CheckStatus
  /** Why, as a key the page translates. */
  reason: string
  target?: string
  group?: string
  protocol?: string
  error?: string
}

export interface TlsProbe {
  group: string
  protocol: string | null
}

export type MailTransport
  = | { kind: 'none' }
    | { kind: 'https', host: string, port: number }
    | { kind: 'smtp', host: string, port: number, secure: boolean }

export function isPostQuantumGroup(group: string) {
  return /MLKEM/i.test(group)
}

function isLoopback(host: string) {
  return host === 'localhost' || host.endsWith('.localhost') || host === '::1' || /^127\./.test(host)
}

// Brackets keep an IPv6 target unambiguous, and valid in the `openssl s_client -connect` the page suggests.
export function formatTarget(host: string, port: number) {
  return net.isIPv6(host) ? `[${host}]:${port}` : `${host}:${port}`
}

function errorMessage(error: unknown) {
  return error instanceof Error ? error.message : String(error)
}

/** Without `groups`, Node's defaults: the ones nodemailer and `$fetch` actually send mail with. */
function handshake(options: tls.ConnectionOptions & { host: string }, groups?: string): Promise<TlsProbe> {
  return new Promise((resolve, reject) => {
    const socket = tls.connect({
      ...options,
      servername: net.isIP(options.host) ? undefined : options.host,
      ...(groups && { ecdhCurve: groups }),
      // Only the key exchange is measured, and nothing is sent: a self-signed relay still deserves an answer.
      rejectUnauthorized: false
    }, () => {
      const info = socket.getEphemeralKeyInfo() as { type?: string, name?: string } | null
      resolve({ group: info?.name ?? info?.type ?? 'unknown', protocol: socket.getProtocol() })
      socket.destroy()
    })
    socket.setTimeout(PROBE_TIMEOUT, () => socket.destroy(new Error('timed out')))
    socket.once('error', reject)
  })
}

export function probeTls(host: string, port: number, groups?: string) {
  return handshake({ host, port }, groups)
}

function smtpReply(socket: net.Socket): Promise<{ code: number, text: string }> {
  return new Promise((resolve, reject) => {
    let buffer = ''
    const onData = (chunk: Buffer) => {
      buffer += chunk.toString('latin1')
      const lines = buffer.split('\r\n').slice(0, -1)
      // The last line of a reply puts a space after the code, the others a hyphen.
      const last = lines.findIndex(line => /^\d{3}(?: |$)/.test(line))
      if (last === -1) return
      cleanup()
      resolve({ code: Number(lines[last]!.slice(0, 3)), text: lines.slice(0, last + 1).join('\n') })
    }
    const onError = (error: Error) => {
      cleanup()
      reject(error)
    }
    const onEnd = () => onError(new Error('connection closed by the relay'))
    function cleanup() {
      socket.off('data', onData)
      socket.off('error', onError)
      socket.off('end', onEnd)
    }
    socket.on('data', onData)
    socket.once('error', onError)
    socket.once('end', onEnd)
  })
}

function expectCode(reply: { code: number, text: string }, code: number) {
  if (reply.code !== code) throw new Error(`relay answered ${reply.text.split('\n').at(-1)}`)
}

/** Null when the relay offers no STARTTLS, which nodemailer then takes as leave to send in clear. */
export async function probeSmtpStartTls(host: string, port: number): Promise<TlsProbe | null> {
  const socket = net.connect({ host, port })
  socket.setTimeout(PROBE_TIMEOUT, () => socket.destroy(new Error('timed out')))
  try {
    expectCode(await smtpReply(socket), 220)
    socket.write('EHLO [127.0.0.1]\r\n')
    const ehlo = await smtpReply(socket)
    expectCode(ehlo, 250)
    if (!/^250[- ]STARTTLS\b/im.test(ehlo.text)) {
      socket.write('QUIT\r\n')
      return null
    }
    socket.write('STARTTLS\r\n')
    expectCode(await smtpReply(socket), 220)
    return await handshake({ host, socket })
  } finally {
    socket.destroy()
  }
}

function fromProbe(id: PostQuantumCheck['id'], target: string, probe: TlsProbe): PostQuantumCheck {
  const hybrid = isPostQuantumGroup(probe.group)
  return {
    id,
    status: hybrid ? 'pass' : 'fail',
    reason: hybrid ? 'hybrid' : 'classical',
    target,
    group: probe.group,
    protocol: probe.protocol ?? undefined
  }
}

async function checkPublicTls(publicUrl: string): Promise<PostQuantumCheck> {
  const url = new URL(publicUrl)
  const host = url.hostname.replace(/^\[|\]$/g, '')
  const port = Number(url.port) || (url.protocol === 'https:' ? 443 : 80)
  const target = formatTarget(host, port)

  if (url.protocol !== 'https:') {
    return { id: 'publicTls', status: isLoopback(host) ? 'skipped' : 'fail', reason: isLoopback(host) ? 'local' : 'not_https', target }
  }
  try {
    return fromProbe('publicTls', target, await probeTls(host, port, BROWSER_GROUPS))
  } catch (error) {
    return { id: 'publicTls', status: 'error', reason: 'unreachable', target, error: errorMessage(error) }
  }
}

async function checkMailTls(transport: MailTransport): Promise<PostQuantumCheck> {
  if (transport.kind === 'none') return { id: 'mailTls', status: 'skipped', reason: 'mail_disabled' }

  const target = formatTarget(transport.host, transport.port)
  // No groups passed: the probe must offer exactly what the real send does, not a hybrid it never would.
  try {
    if (transport.kind === 'smtp' && !transport.secure) {
      const probe = await probeSmtpStartTls(transport.host, transport.port)
      if (probe) return fromProbe('mailTls', target, probe)
      // A relay on this machine puts nothing on the network itself: the hop that matters is the next one, which no probe from here can see.
      return isLoopback(transport.host)
        ? { id: 'mailTls', status: 'error', reason: 'local_relay', target }
        : { id: 'mailTls', status: 'fail', reason: 'plaintext', target }
    }
    return fromProbe('mailTls', target, await probeTls(transport.host, transport.port))
  } catch (error) {
    return { id: 'mailTls', status: 'error', reason: 'unreachable', target, error: errorMessage(error) }
  }
}

/** Runs every probe live, uncached: the page exists to tell whether a proxy change just took. */
export async function runPostQuantumChecks({ publicUrl, mail }: { publicUrl: string, mail: MailTransport }) {
  const checks: PostQuantumCheck[] = [
    // Symmetric only — AES-256-GCM, Argon2id, SHA-256 — so there is nothing to measure, only to state.
    { id: 'encryption', status: 'pass', reason: 'symmetric' },
    ...await Promise.all([checkPublicTls(publicUrl), checkMailTls(mail)])
  ]

  const statuses = checks.map(check => check.status)
  const overall: Exclude<CheckStatus, 'skipped'> = statuses.includes('fail') ? 'fail' : statuses.includes('error') ? 'error' : 'pass'

  return { checkedAt: new Date().toISOString(), overall, checks }
}
