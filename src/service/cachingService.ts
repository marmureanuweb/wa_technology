'use strict'

// Minimal structural type of the injected Redis client (ioredis via @fastify/redis).
// The service NEVER creates its own client, it receives one (Dependency Injection).
interface RedisLike {
  get(key: string): Promise<string | null>
  set(key: string, value: string, mode: string, ttlSeconds: number): Promise<unknown>
  del(key: string): Promise<unknown>
}

// Just the logging methods
interface LoggerLike {
  warn(obj: unknown, msg?: string): void
  error(obj: unknown, msg?: string): void
  info(obj: unknown, msg?: string): void
}

interface CachingOptions {
  ttlSeconds?: number
  failureThreshold?: number
  cooldownMs?: number
}

/**
 * CachingService is the read side of the Cache-Aside pattern:
 *   1. try Redis
 *   2. on a miss OR a Redis failure, load from the source of truth (Mongo)
 *   3. best-effort backfill Redis for the next request
 *
 * On top of that it provides:
 *   - Request Collapsing (promise memoization): concurrent misses for the same
 *     key share a single loader promise, so the database is queried once.
 *   - A Redis health guard (lightweight circuit breaker) so a failing Redis
 *     FAILS OPEN to the source instead of taking the endpoint down, and we stop
 *     hammering a dead Redis for a cooldown window.
 */
class CachingService {
  redis: RedisLike
  log: LoggerLike
  ttlSeconds: number
  failureThreshold: number
  cooldownMs: number

  // request collapsing: one in-flight loader promise per cache key
  inFlight: Map<string, Promise<unknown>>

  // Redis health guard (circuit breaker state for the Redis dependency)
  redisFailures: number
  redisOpenUntil: number

  constructor(redis: RedisLike, log: LoggerLike, options: CachingOptions = {}) {
    this.redis = redis
    this.log = log
    this.ttlSeconds = options.ttlSeconds ?? 60
    this.failureThreshold = options.failureThreshold ?? 5
    this.cooldownMs = options.cooldownMs ?? 10000
    this.inFlight = new Map()
    this.redisFailures = 0
    this.redisOpenUntil = 0
  }

  // Is the Redis guard currently OPEN? (skip Redis entirely, go straight to source)
  redisCircuitOpen(): boolean {
    return Date.now() < this.redisOpenUntil
  }

  recordRedisSuccess(): void {
    this.redisFailures = 0
    this.redisOpenUntil = 0
  }

  recordRedisFailure(err: unknown): void {
    this.redisFailures += 1
    if (this.redisFailures >= this.failureThreshold && !this.redisCircuitOpen()) {
      this.redisOpenUntil = Date.now() + this.cooldownMs
      // logged for the monitoring team, as required by the resiliency spec
      this.log.error(
        { err, cooldownMs: this.cooldownMs },
        'Redis circuit OPENED, failing open to database',
      )
    } else {
      this.log.warn({ err }, 'Redis error, failing open to database for this request')
    }
  }

  /**
   * Cache-Aside read-through with request collapsing and fail-open.
   * @param key    cache key
   * @param loader function that reads the source of truth (e.g. Mongo)
   * @param ttlSeconds
   */
  async getOrLoad<T>(key: string, loader: () => Promise<T>, ttlSeconds?: number): Promise<T> {
    const ttl = ttlSeconds ?? this.ttlSeconds

    // 1) Try Redis first, unless the guard has tripped.
    if (!this.redisCircuitOpen()) {
      try {
        const cached = await this.redis.get(key)
        this.recordRedisSuccess()
        if (cached !== null && cached !== undefined) {
          return JSON.parse(cached) as T
        }
      } catch (err) {
        // FAIL OPEN: swallow the Redis error and continue to the source.
        this.recordRedisFailure(err)
      }
    }

    // 2) Miss (or Redis unavailable): collapse concurrent loads into one query.
    const existing = this.inFlight.get(key)
    if (existing) {
      return existing as Promise<T>
    }

    const promise = (async () => {
      const data = await loader()
      // 3) Best-effort backfill. A Redis write failure must never break the response.
      if (!this.redisCircuitOpen()) {
        try {
          await this.redis.set(key, JSON.stringify(data), 'EX', ttl)
          this.recordRedisSuccess()
        } catch (err) {
          this.recordRedisFailure(err)
        }
      }
      return data
    })()

    this.inFlight.set(key, promise)
    try {
      return (await promise) as T
    } finally {
      this.inFlight.delete(key)
    }
  }

  /** Immediate cache invalidation, e.g. after a banner is updated in the CMS. */
  async invalidate(key: string): Promise<void> {
    try {
      await this.redis.del(key)
      this.log.info({ key }, 'Cache invalidated')
    } catch (err) {
      // Not fatal: the TTL will expire the stale entry as a safety net.
      this.log.warn({ err, key }, 'Redis invalidate failed, relying on TTL')
    }
  }
}

module.exports = { CachingService }
