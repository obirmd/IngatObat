const WINDOW_MS = 15 * 60 * 1000
const MAX_FAILURES = 5
const failuresByIp = new Map<string, number[]>()

function prune(now: number) {
  for (const [ip, timestamps] of Array.from(failuresByIp.entries())) {
    const fresh = timestamps.filter((timestamp) => now - timestamp < WINDOW_MS)
    if (fresh.length) failuresByIp.set(ip, fresh)
    else failuresByIp.delete(ip)
  }
  while (failuresByIp.size >= 10_000) {
    const oldestKey = failuresByIp.keys().next().value
    if (!oldestKey) break
    failuresByIp.delete(oldestKey)
  }
}

function clientIp(request: Request) {
  const forwarded = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim()
  return request.headers.get('x-real-ip')?.trim() || forwarded || 'unknown'
}

export function isLoginRateLimited(request: Request, now = Date.now()) {
  if (failuresByIp.size > 1_000) prune(now)
  const ip = clientIp(request)
  const fresh = (failuresByIp.get(ip) ?? []).filter((timestamp) => now - timestamp < WINDOW_MS)
  failuresByIp.set(ip, fresh)
  return { limited: fresh.length >= MAX_FAILURES, retryAfterSeconds: Math.max(1, Math.ceil((WINDOW_MS - (now - (fresh[0] ?? now))) / 1000)) }
}

export function recordLoginFailure(request: Request, now = Date.now()) {
  if (failuresByIp.size > 1_000) prune(now)
  const ip = clientIp(request)
  const fresh = (failuresByIp.get(ip) ?? []).filter((timestamp) => now - timestamp < WINDOW_MS)
  fresh.push(now)
  failuresByIp.set(ip, fresh)
}

export function clearLoginFailures(request: Request) {
  failuresByIp.delete(clientIp(request))
}
