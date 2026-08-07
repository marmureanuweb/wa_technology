'use strict'

const Fastify = require('fastify')
const fastifyMongodb = require('@fastify/mongodb')
const Redis = require('ioredis')
const circuitBreaker = require('@fastify/circuit-breaker')

const { CachingService } = require('./service/cachingService.ts')
const { BannerService } = require('./service/bannerService.ts')
const { registerApiAuth } = require('./service/auth.ts')

const fastify = Fastify({ logger: true })

const port = Number(process.env.PORT) || 3000
const cacheTtlSeconds = Number(process.env.CACHE_TTL_SECONDS) || 60

async function build() {
  // --- Infrastructure clients (created here, INJECTED into the services) ---
  await fastify.register(fastifyMongodb, {
    forceClose: true,
    url: process.env.MONGODB_URL || 'mongodb://mongo:27017/wa_technology',
  })

  // Redis client injected DIRECTLY (not via @fastify/redis) so a Redis outage
  // never blocks startup: @fastify/redis waits for the 'ready' event during
  // registration, which would crash/hang boot when Redis is down. With
  // lazyConnect the app boots regardless, connects in the background, and the
  // cache-aside layer falls back to Mongo until Redis recovers.
  const redisClient = new Redis({
    host: process.env.REDIS_HOST || 'caching',
    port: Number(process.env.REDIS_PORT) || 6379,
    lazyConnect: true, // don't connect (or block) at boot
    enableOfflineQueue: false, // fail fast instead of queueing when down -> fail open
    maxRetriesPerRequest: 1,
    // keep trying to reconnect in the background so we recover automatically
    retryStrategy: (times: number) => Math.min(times * 200, 2000),
  })

  // Never let a Redis error crash the process; the request path fails open.
  redisClient.on('error', (err: Error) => {
    fastify.log.debug({ err: err.message }, 'redis client error (handled, failing open)')
  })

  // Warm up the connection without awaiting it, so boot is not gated on Redis.
  redisClient.connect().catch((err: Error) => {
    fastify.log.warn({ err: err.message }, 'initial Redis connect failed; serving from Mongo until it recovers')
  })

  fastify.decorate('redis', redisClient)
  fastify.addHook('onClose', async () => {
    try {
      await redisClient.quit()
    } catch (err) {
      redisClient.disconnect()
    }
  })

  // Route-level circuit breaker (@fastify/circuit-breaker): protects the whole
  // handler, so if the DB path itself degrades under load the route trips fast.
  await fastify.register(circuitBreaker, {
    threshold: Number(process.env.CB_THRESHOLD) || 5,
    timeout: Number(process.env.CB_TIMEOUT_MS) || 5000,
    resetTimeout: Number(process.env.CB_RESET_MS) || 10000,
  })

  // Public health/root route (outside /api, no auth).
  fastify.get('/', async () => ({ hello: 'WA TECHNOLOGY TEST!' }))

  // --- Protected /api scope: bearer auth for every route under /api ---
  fastify.register(async (api: any) => {
    // Decorators from above are available here, so we compose the service layer
    // with the injected Redis + Mongo clients.
    const caching = new CachingService(api.redis, api.log, { ttlSeconds: cacheTtlSeconds })
    const bannersCollection = api.mongo.db.collection('banners')
    const bannerService = new BannerService(caching, bannersCollection, { ttlSeconds: cacheTtlSeconds })

    // Bearer auth protects everything declared in this scope.
    await registerApiAuth(api)

    api.get('/', async () => ({
      api: 'List of API routes',
      banners: '/api/banners',
      banner: '/api/banner/:id',
    }))

    // GET /api/banners -> cache-aside list, guarded by the route circuit breaker.
    api.get('/banners', { preHandler: api.circuitBreaker() }, async () => {
      const banners = await bannerService.getBanners()
      return { banners }
    })

    // GET /api/banner/:id -> single banner lookup (direct read).
    api.get('/banner/:id', { preHandler: api.circuitBreaker() }, async (req: any, reply: any) => {
      let id
      try {
        id = new api.mongo.ObjectId(req.params.id)
      } catch (err) {
        return reply.code(404).send({ message: 'Banner not found' })
      }

      const banner = await bannersCollection.findOne({ _id: id })
      if (!banner) {
        return reply.code(404).send({ message: 'Banner not found' })
      }
      return banner
    })
  }, { prefix: '/api' })

  return fastify
}

const start = async () => {
  try {
    await build()
    await fastify.listen({ port, host: '0.0.0.0' })
    fastify.log.info(`Fastify server running at http://localhost:${port}`)
  } catch (err) {
    fastify.log.error(err)
    process.exit(1)
  }
}

start()
