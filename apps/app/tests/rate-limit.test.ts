import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { checkRateLimit } from '../server/utils/rate-limit'

const MINUTE = 60 * 1000

// `useStorage` is a Nitro auto-import; a Map stands in for the memory driver.
beforeEach(() => {
  const items = new Map<string, unknown>()
  vi.stubGlobal('useStorage', () => ({
    getItem: async (key: string) => items.get(key) ?? null,
    setItem: async (key: string, value: unknown) => void items.set(key, value)
  }))
  vi.useFakeTimers()
  vi.setSystemTime(new Date('2026-12-07T12:00:00Z'))
})

afterEach(() => {
  vi.unstubAllGlobals()
  vi.useRealTimers()
})

const hit = (limit: number | null, cost?: number) =>
  checkRateLimit({ scope: 'user', identifier: 'user-1', kind: 'email-recipients', limit, periodMinutes: 10, cost })

describe('checkRateLimit', () => {
  it('counts one per hit by default', async () => {
    expect((await hit(2)).allowed).toBe(true)
    expect((await hit(2)).allowed).toBe(true)
    expect((await hit(2)).allowed).toBe(false)
  })

  it('counts the cost of each hit against the limit', async () => {
    expect(await hit(20, 3)).toMatchObject({ allowed: true, remaining: 17 })
    expect(await hit(20, 15)).toMatchObject({ allowed: true, remaining: 2 })
    expect(await hit(20, 3)).toMatchObject({ allowed: false, remaining: 2 })
  })

  it('uses nothing on a refused hit, so a smaller one still fits', async () => {
    await hit(20, 18)
    expect((await hit(20, 3)).allowed).toBe(false)
    expect(await hit(20, 2)).toMatchObject({ allowed: true, remaining: 0 })
  })

  it('refuses a single hit larger than the limit, even in a fresh window', async () => {
    expect((await hit(5, 6)).allowed).toBe(false)
    expect(await hit(5, 5)).toMatchObject({ allowed: true, remaining: 0 })
  })

  it('starts over once the period has passed', async () => {
    await hit(20, 20)
    const refused = await hit(20, 1)
    expect(refused.allowed).toBe(false)
    expect(refused.resetAt).toBe(Date.now() + 10 * MINUTE)

    vi.advanceTimersByTime(10 * MINUTE)
    expect(await hit(20, 20)).toMatchObject({ allowed: true, remaining: 0 })
  })

  it('lets everything through when unlimited', async () => {
    expect(await hit(null, 1_000)).toMatchObject({ allowed: true, remaining: Number.POSITIVE_INFINITY })
  })

  it('lets only one of two concurrent hits through when both would not fit', async () => {
    const results = await Promise.all([hit(20, 15), hit(20, 15)])
    expect(results.map(result => result.allowed).sort()).toEqual([false, true])
    expect(await hit(20, 5)).toMatchObject({ allowed: true, remaining: 0 })
  })

  it('keeps separate counters per account', async () => {
    await hit(3, 3)
    const other = await checkRateLimit({ scope: 'user', identifier: 'user-2', kind: 'email-recipients', limit: 3, periodMinutes: 10, cost: 3 })
    expect(other.allowed).toBe(true)
  })
})
