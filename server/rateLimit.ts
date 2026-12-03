import type { Response, NextFunction } from 'express';
import type { AuthenticatedRequest } from './verifyAuth.ts';

interface Bucket {
  timestamps: number[];
  lastSeen: number;
}

export function createRateLimiter(options: {
  windowMs: number;
  maxRequests: number;
  label: string;
  maxBuckets?: number;
}) {
  const maxBuckets = options.maxBuckets ?? 50_000;
  const buckets = new Map<string, Bucket>();

  const cleanupIntervalMs = Math.min(60_000, Math.max(15_000, options.windowMs));
  const timer = setInterval(() => {
    const cutoff = Date.now() - options.windowMs;
    for (const [k, b] of buckets.entries()) {
      if (b.lastSeen <= cutoff) {
        buckets.delete(k);
      }
    }
  }, cleanupIntervalMs);
  if (typeof timer.unref === 'function') {
    timer.unref();
  }

  return (req: AuthenticatedRequest, res: Response, next: NextFunction): void => {
    const key = req.uid || req.ip || 'anonymous';
    const now = Date.now();
    const cutoff = now - options.windowMs;

    const existing = buckets.get(key);
    const activeTimestamps = existing ? existing.timestamps.filter((t) => t > cutoff) : [];

    res.setHeader('X-RateLimit-Limit', String(options.maxRequests));

    if (activeTimestamps.length >= options.maxRequests) {
      const oldestActive = activeTimestamps[0] ?? now;
      const retryAfterSec = Math.max(1, Math.ceil((oldestActive + options.windowMs - now) / 1000));
      res.setHeader('Retry-After', String(retryAfterSec));
      res.setHeader('X-RateLimit-Remaining', '0');

      if (existing) {
        buckets.delete(key);
        buckets.set(key, { timestamps: activeTimestamps, lastSeen: now });
      }

      res.status(429).json({
        error: `Rate limit reached for ${options.label}. Please wait ${retryAfterSec}s and try again.`,
      });
      return;
    }

    activeTimestamps.push(now);

    if (existing) {
      buckets.delete(key);
    } else if (buckets.size >= maxBuckets) {
      const oldestKey = buckets.keys().next().value;
      if (oldestKey !== undefined) {
        buckets.delete(oldestKey);
      }
    }

    buckets.set(key, { timestamps: activeTimestamps, lastSeen: now });
    res.setHeader('X-RateLimit-Remaining', String(Math.max(0, options.maxRequests - activeTimestamps.length)));
    next();
  };
}
