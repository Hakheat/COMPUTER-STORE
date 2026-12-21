/**
 * High-Performance Cache Service (Redis + In-Memory LRU Fallback).
 * - If REDIS_URL is set and `redis` package is installed, connects to Redis automatically.
 * - Otherwise uses a fast, bounded in-memory TTL cache so caching works immediately with zero setup.
 */
class CacheService {
  constructor() {
    this.mode = 'memory-lru';
    this.redisClient = null;
    this.memory = new Map();
    this.maxEntries = 500;
    this.stats = { hits: 0, misses: 0, sets: 0, invalidations: 0 };
  }

  async initialize() {
    const redisUrl = process.env.REDIS_URL || '';
    if (!redisUrl) return this;

    try {
      const redis = await import('redis');
      const client = redis.createClient({ url: redisUrl });
      client.on('error', (err) => {
        console.warn('[cache] Redis error, falling back to memory:', err.message);
      });
      await client.connect();
      this.redisClient = client;
      this.mode = 'redis';
      console.log('[cache] Connected to Redis.');
    } catch (err) {
      console.warn(`[cache] Redis unavailable (${err.message}); using fast in-memory LRU cache.`);
      this.mode = 'memory-lru';
    }
    return this;
  }

  async get(key) {
    if (this.redisClient && this.mode === 'redis') {
      try {
        const raw = await this.redisClient.get(key);
        if (raw === null) {
          this.stats.misses += 1;
          return null;
        }
        this.stats.hits += 1;
        return JSON.parse(raw);
      } catch {
        // fall through to memory
      }
    }

    const entry = this.memory.get(key);
    if (!entry) {
      this.stats.misses += 1;
      return null;
    }
    if (entry.expiresAt <= Date.now()) {
      this.memory.delete(key);
      this.stats.misses += 1;
      return null;
    }
    // LRU touch
    this.memory.delete(key);
    this.memory.set(key, entry);
    this.stats.hits += 1;
    return entry.value;
  }

  async set(key, value, ttlSeconds = 30) {
    this.stats.sets += 1;
    if (this.redisClient && this.mode === 'redis') {
      try {
        await this.redisClient.set(key, JSON.stringify(value), { EX: ttlSeconds });
        return;
      } catch {
        // fall through to memory
      }
    }

    if (this.memory.size >= this.maxEntries) {
      const oldestKey = this.memory.keys().next().value;
      if (oldestKey !== undefined) this.memory.delete(oldestKey);
    }
    this.memory.set(key, { value, expiresAt: Date.now() + ttlSeconds * 1000 });
  }

  async invalidatePrefix(prefix) {
    this.stats.invalidations += 1;
    if (this.redisClient && this.mode === 'redis') {
      try {
        const keys = await this.redisClient.keys(`${prefix}*`);
        if (keys.length) await this.redisClient.del(keys);
      } catch {
        // ignore
      }
    }
    for (const key of this.memory.keys()) {
      if (key.startsWith(prefix)) this.memory.delete(key);
    }
  }

  async clear() {
    this.memory.clear();
    if (this.redisClient && this.mode === 'redis') {
      try {
        await this.redisClient.flushDb();
      } catch {
        // ignore
      }
    }
  }

  getStats() {
    const total = this.stats.hits + this.stats.misses;
    return {
      mode: this.mode,
      redisConfigured: Boolean(process.env.REDIS_URL),
      entries: this.memory.size,
      hits: this.stats.hits,
      misses: this.stats.misses,
      hitRate: total > 0 ? `${Math.round((this.stats.hits / total) * 100)}%` : '0%',
      invalidations: this.stats.invalidations,
    };
  }
}

export const cacheService = new CacheService();
