// Minimal structural type of the injected Redis client (ioredis via @fastify/redis).
// The service NEVER creates its own client, it receives one (Dependency Injection).
interface RedisLike {
  get(key: string): Promise<string | null>
  set(key: string, value: string, mode: string, ttlSeconds: number): Promise<unknown>
  del(key: string): Promise<unknown>
}
