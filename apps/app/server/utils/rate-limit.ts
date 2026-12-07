interface RateLimitWindow {
  count: number
  windowStart: number
}

interface RateLimitResult {
  allowed: boolean
  remaining: number
  resetAt: number
}

// Hits on the same key run one after the other, so two concurrent hits cannot both read the same count.
// That holds within this process only: a driver shared by several processes would need an atomic increment of its own.
const pending = new Map<string, Promise<unknown>>()

function oneAtATime<T>(key: string, task: () => Promise<T>): Promise<T> {
  const run = (pending.get(key) ?? Promise.resolve()).then(task, task)
  const settled = run.catch(() => {})
  pending.set(key, settled)
  void settled.then(() => {
    if (pending.get(key) === settled) pending.delete(key)
  })
  return run
}

// Fixed-window counter on unstorage; swapping the memory driver for a shared one is a nuxt.config change, not a change here.
// `cost` is how many units one hit uses, e.g. the recipients of one share; a refused hit uses none.
export async function checkRateLimit(params: {
  scope: 'ip' | 'user'
  identifier: string
  kind: string
  limit: number | null
  periodMinutes: number
  cost?: number
}): Promise<RateLimitResult> {
  if (params.limit === null) {
    return { allowed: true, remaining: Number.POSITIVE_INFINITY, resetAt: 0 }
  }

  const limit = params.limit
  const cost = params.cost ?? 1
  const key = `${params.scope}:${params.kind}:${params.identifier}`
  const windowMs = params.periodMinutes * 60 * 1000

  return oneAtATime(key, async () => {
    const storage = useStorage('ratelimit')
    const now = Date.now()
    const entry = await storage.getItem<RateLimitWindow>(key)

    const current = entry && now - entry.windowStart < windowMs ? entry : { count: 0, windowStart: now }
    const resetAt = current.windowStart + windowMs

    if (current.count + cost > limit) {
      return { allowed: false, remaining: Math.max(limit - current.count, 0), resetAt }
    }

    await storage.setItem<RateLimitWindow>(key, { count: current.count + cost, windowStart: current.windowStart })
    return { allowed: true, remaining: limit - current.count - cost, resetAt }
  })
}
