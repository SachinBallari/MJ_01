export interface RateLimiter {
  take(key: string, limit: number, windowMs: number): boolean;
  clear(key: string): void;
}
class MemoryLimiter implements RateLimiter {
  private buckets = new Map<string, { hits: number; end: number }>();
  take(key: string, limit: number, windowMs: number) {
    const now = Date.now();
    if (this.buckets.size > 5000)
      for (const [k, v] of this.buckets)
        if (v.end <= now) this.buckets.delete(k);
    let bucket = this.buckets.get(key);
    if (!bucket || bucket.end <= now) {
      bucket = { hits: 0, end: now + windowMs };
      this.buckets.set(key, bucket);
    }
    bucket.hits++;
    return bucket.hits <= limit;
  }
  clear(key: string) {
    this.buckets.delete(key);
  }
}
export const limiter: RateLimiter = new MemoryLimiter();
