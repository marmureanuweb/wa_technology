'use strict'

// Structural type of the injected caching layer (see cachingService.ts).
interface CacheLike {
  getOrLoad<T>(key: string, loader: () => Promise<T>, ttlSeconds?: number): Promise<T>
  invalidate(key: string): Promise<void>
}

// Structural type of the injected Mongo collection (the "database client").
interface BannerCollectionLike {
  find(query: object): { toArray(): Promise<unknown[]> }
}

// Single source of truth for the cache key, reused by reads and invalidation.
const BANNERS_CACHE_KEY = 'banners:all'

interface BannerServiceOptions {
  ttlSeconds?: number
}

/**
 * BannerService implements the Cache-Aside pattern through the injected
 * CachingService. Both the cache (Redis) and the data source (Mongo collection)
 * are INJECTED via the constructor, so the service is decoupled and testable.
 */
class BannerService {
  cache: CacheLike
  collection: BannerCollectionLike
  ttlSeconds: number

  constructor(cache: CacheLike, collection: BannerCollectionLike, options: BannerServiceOptions = {}) {
    this.cache = cache
    this.collection = collection
    this.ttlSeconds = options.ttlSeconds ?? 60
  }

  /**
   * Backs GET /api/banners. Returns the full banners list, served from Redis
   * when warm and loaded from Mongo on a miss. Request collapsing + fail-open
   * are handled by the injected CachingService.
   */
  async getBanners(): Promise<unknown[]> {
    return this.cache.getOrLoad<unknown[]>(
      BANNERS_CACHE_KEY,
      () => this.collection.find({}).toArray(),
      this.ttlSeconds,
    )
  }

  /** Immediate invalidation to call after a CMS create/update/delete of a banner. */
  async invalidateBanners(): Promise<void> {
    await this.cache.invalidate(BANNERS_CACHE_KEY)
  }
}

module.exports = { BannerService, BANNERS_CACHE_KEY }
