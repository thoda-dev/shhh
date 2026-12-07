interface RateLimitWindow {
  count: number
  windowStart: number
}

interface RateLimitResult {
  allowed: boolean
  remaining: number
  resetAt: number
}

// Fixed-window counter on unstorage; swapping the memory driver for a shared one is a nuxt.config change, not a change here.
// Not atomic under concurrent hits on the same key — acceptable for abuse throttling, which is not a security boundary.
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

  const cost = params.cost ?? 1

  const storage = useStorage('ratelimit')
  const key = `${params.scope}:${params.kind}:${params.identifier}`
  const windowMs = params.periodMinutes * 60 * 1000
  const now = Date.now()

  const entry = await storage.getItem<RateLimitWindow>(key)

  const current = entry && now - entry.windowStart < windowMs ? entry : { count: 0, windowStart: now }
  const resetAt = current.windowStart + windowMs

  if (current.count + cost > params.limit) {
    return { allowed: false, remaining: Math.max(params.limit - current.count, 0), resetAt }
  }

  await storage.setItem<RateLimitWindow>(key, { count: current.count + cost, windowStart: current.windowStart })
  return { allowed: true, remaining: params.limit - current.count - cost, resetAt }
}
