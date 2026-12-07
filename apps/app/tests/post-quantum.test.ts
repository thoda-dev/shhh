import { execFileSync } from 'node:child_process'
import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import net from 'node:net'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import tls from 'node:tls'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { BROWSER_GROUPS, formatTarget, isPostQuantumGroup, probeSmtpStartTls, probeTls, runPostQuantumChecks } from '../server/utils/post-quantum'

const HYBRID = 'X25519MLKEM768'
const CLASSICAL = 'X25519'
// A hybrid neither browsers nor Node offer by default, ahead of a classical fallback: whoever only offers the defaults lands on X25519.
const UNOFFERED_HYBRID = 'SecP256r1MLKEM768:X25519'

let key: Buffer
let cert: Buffer
const servers: net.Server[] = []

// Node cannot mint a certificate, so the openssl CLI does, once for the whole suite.
beforeAll(() => {
  const dir = mkdtempSync(join(tmpdir(), 'shhh-pq-'))
  execFileSync('openssl', ['req', '-x509', '-newkey', 'ec', '-pkeyopt', 'ec_paramgen_curve:prime256v1', '-nodes', '-days', '1', '-subj', '/CN=localhost', '-keyout', join(dir, 'key.pem'), '-out', join(dir, 'cert.pem')], { stdio: 'ignore' })
  key = readFileSync(join(dir, 'key.pem'))
  cert = readFileSync(join(dir, 'cert.pem'))
  rmSync(dir, { recursive: true })
})

afterAll(() => {
  for (const server of servers) server.close()
})

async function listen(server: net.Server) {
  servers.push(server)
  await new Promise<void>(resolve => server.listen(0, '127.0.0.1', resolve))
  return (server.address() as net.AddressInfo).port
}

function tlsServer(ecdhCurve: string) {
  return listen(tls.createServer({ key, cert, ecdhCurve }, socket => socket.end()))
}

function smtpServer({ starttls, ecdhCurve = HYBRID }: { starttls: boolean, ecdhCurve?: string }) {
  return listen(net.createServer((socket) => {
    let buffer = ''
    socket.write('220 test ESMTP\r\n')
    const onData = (chunk: Buffer) => {
      buffer += chunk.toString()
      let index
      while ((index = buffer.indexOf('\r\n')) !== -1) {
        const line = buffer.slice(0, index).toUpperCase()
        buffer = buffer.slice(index + 2)
        if (line.startsWith('EHLO')) socket.write(starttls ? '250-test\r\n250-STARTTLS\r\n250 OK\r\n' : '250-test\r\n250 OK\r\n')
        else if (line === 'QUIT') socket.end('221 bye\r\n')
        else if (line === 'STARTTLS') {
          socket.off('data', onData)
          socket.write('220 go ahead\r\n')
          const secure = new tls.TLSSocket(socket, { isServer: true, secureContext: tls.createSecureContext({ key, cert, ecdhCurve }) })
          secure.on('error', () => {})
        }
      }
    }
    socket.on('data', onData)
    socket.on('error', () => {})
  }))
}

describe('isPostQuantumGroup', () => {
  it('recognises the ML-KEM hybrids', () => {
    expect(isPostQuantumGroup('X25519MLKEM768')).toBe(true)
    expect(isPostQuantumGroup('SecP256r1MLKEM768')).toBe(true)
  })

  it('rejects the classical groups', () => {
    expect(isPostQuantumGroup('X25519')).toBe(false)
    expect(isPostQuantumGroup('prime256v1')).toBe(false)
    expect(isPostQuantumGroup('DH')).toBe(false)
  })
})

describe('formatTarget', () => {
  it('brackets an IPv6 host, and only that', () => {
    expect(formatTarget('2001:db8::1', 8443)).toBe('[2001:db8::1]:8443')
    expect(formatTarget('127.0.0.1', 25)).toBe('127.0.0.1:25')
    expect(formatTarget('smtp.example.com', 587)).toBe('smtp.example.com:587')
  })
})

describe('probeTls', () => {
  it('reports the hybrid group a post-quantum server picks', async () => {
    const port = await tlsServer(HYBRID)
    await expect(probeTls('127.0.0.1', port)).resolves.toMatchObject({ group: HYBRID, protocol: 'TLSv1.3' })
  })

  it('still completes against a classical server, and names its group', async () => {
    const port = await tlsServer(CLASSICAL)
    await expect(probeTls('127.0.0.1', port)).resolves.toMatchObject({ group: CLASSICAL })
  })

  it('never reaches a hybrid that only a wider offer would get', async () => {
    const port = await tlsServer(UNOFFERED_HYBRID)
    await expect(probeTls('127.0.0.1', port)).resolves.toMatchObject({ group: CLASSICAL })
    await expect(probeTls('127.0.0.1', port, BROWSER_GROUPS)).resolves.toMatchObject({ group: CLASSICAL })
  })
})

describe('probeSmtpStartTls', () => {
  it('upgrades the connection and reports the group', async () => {
    const port = await smtpServer({ starttls: true })
    await expect(probeSmtpStartTls('127.0.0.1', port)).resolves.toMatchObject({ group: HYBRID })
  })

  it('reports a classical upgrade as such', async () => {
    const port = await smtpServer({ starttls: true, ecdhCurve: CLASSICAL })
    await expect(probeSmtpStartTls('127.0.0.1', port)).resolves.toMatchObject({ group: CLASSICAL })
  })

  it('returns null when the relay offers no STARTTLS', async () => {
    const port = await smtpServer({ starttls: false })
    await expect(probeSmtpStartTls('127.0.0.1', port)).resolves.toBeNull()
  })
})

describe('runPostQuantumChecks', () => {
  function byId(report: Awaited<ReturnType<typeof runPostQuantumChecks>>) {
    return Object.fromEntries(report.checks.map(check => [check.id, check]))
  }

  it('passes when every leg negotiates a hybrid', async () => {
    const web = await tlsServer(HYBRID)
    const mail = await smtpServer({ starttls: true })
    const report = await runPostQuantumChecks({ publicUrl: `https://127.0.0.1:${web}`, mail: { kind: 'smtp', host: '127.0.0.1', port: mail, secure: false } })

    expect(report.overall).toBe('pass')
    expect(byId(report)).toMatchObject({
      encryption: { status: 'pass' },
      publicTls: { status: 'pass', reason: 'hybrid', group: HYBRID },
      mailTls: { status: 'pass', reason: 'hybrid' }
    })
  })

  it('fails on a classical public endpoint', async () => {
    const web = await tlsServer(CLASSICAL)
    const report = await runPostQuantumChecks({ publicUrl: `https://127.0.0.1:${web}/`, mail: { kind: 'none' } })

    expect(report.overall).toBe('fail')
    expect(byId(report)).toMatchObject({
      publicTls: { status: 'fail', reason: 'classical', group: CLASSICAL },
      mailTls: { status: 'skipped', reason: 'mail_disabled' }
    })
  })

  it('fails where browsers and the mail transport would settle on a classical group', async () => {
    const web = await tlsServer(UNOFFERED_HYBRID)
    const relay = await smtpServer({ starttls: true, ecdhCurve: UNOFFERED_HYBRID })
    const api = await tlsServer(UNOFFERED_HYBRID)

    const smtp = await runPostQuantumChecks({ publicUrl: `https://127.0.0.1:${web}`, mail: { kind: 'smtp', host: '127.0.0.1', port: relay, secure: false } })
    expect(smtp.overall).toBe('fail')
    expect(byId(smtp)).toMatchObject({
      publicTls: { status: 'fail', reason: 'classical', group: CLASSICAL },
      mailTls: { status: 'fail', reason: 'classical', group: CLASSICAL }
    })

    const https = await runPostQuantumChecks({ publicUrl: 'http://localhost:3000', mail: { kind: 'https', host: '127.0.0.1', port: api } })
    expect(byId(https).mailTls).toMatchObject({ status: 'fail', reason: 'classical', group: CLASSICAL })
  })

  it('fails on a public URL in plain HTTP, and skips a local one', async () => {
    const remote = await runPostQuantumChecks({ publicUrl: 'http://shhh.example.com', mail: { kind: 'none' } })
    expect(byId(remote).publicTls).toMatchObject({ status: 'fail', reason: 'not_https' })

    const local = await runPostQuantumChecks({ publicUrl: 'http://localhost:3000', mail: { kind: 'none' } })
    expect(local.overall).toBe('pass')
    expect(byId(local).publicTls).toMatchObject({ status: 'skipped', reason: 'local' })
  })

  it('never passes overall behind a local relay without STARTTLS, whose next hop it cannot see', async () => {
    const web = await tlsServer(HYBRID)
    const relay = await smtpServer({ starttls: false })
    const report = await runPostQuantumChecks({ publicUrl: `https://127.0.0.1:${web}`, mail: { kind: 'smtp', host: '127.0.0.1', port: relay, secure: false } })
    expect(report.overall).toBe('error')
    expect(byId(report).mailTls).toMatchObject({ status: 'error', reason: 'local_relay' })
  })

  it('reports an unreachable endpoint as an error, not a failure', async () => {
    const closed = await listen(net.createServer())
    servers.pop()!.close()
    await new Promise(resolve => setTimeout(resolve, 10))

    const report = await runPostQuantumChecks({ publicUrl: `https://127.0.0.1:${closed}`, mail: { kind: 'https', host: '127.0.0.1', port: closed } })
    expect(report.overall).toBe('error')
    expect(byId(report)).toMatchObject({
      publicTls: { status: 'error', reason: 'unreachable', target: `127.0.0.1:${closed}` },
      mailTls: { status: 'error', reason: 'unreachable' }
    })

    const ipv6 = await runPostQuantumChecks({ publicUrl: `https://[::1]:${closed}`, mail: { kind: 'none' } })
    expect(byId(ipv6).publicTls).toMatchObject({ status: 'error', target: `[::1]:${closed}` })
  })
})
