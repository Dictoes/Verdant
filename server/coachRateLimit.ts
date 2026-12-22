export const DAILY_COACH_QUOTA = 25;

export interface CoachQuotaStatus {
  used: number;
  limit: number;
  remaining: number;
  resetAt: string;
}

export interface CoachRateLimitResult {
  allowed: boolean;
  reason: 'daily' | 'burst' | null;
  retryAfterSec: number;
  quota: CoachQuotaStatus;
}

const COACH_BURST_BUCKETS = new Map<string, number[]>();
const COACH_DAILY_BUCKETS = new Map<string, number>();

function getUtcDayWindow(now: number): { dayKey: string; resetAt: string; retryAfterSec: number } {
  const date = new Date(now);
  const dayKey = date.toISOString().slice(0, 10);
  const nextMidnight = Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate() + 1);
  return {
    dayKey,
    resetAt: new Date(nextMidnight).toISOString(),
    retryAfterSec: Math.max(1, Math.ceil((nextMidnight - now) / 1000)),
  };
}

export function getCoachQuotaStatus(
  key: string,
  dailyLimit = DAILY_COACH_QUOTA,
): CoachQuotaStatus {
  const { dayKey, resetAt } = getUtcDayWindow(Date.now());
  const used = COACH_DAILY_BUCKETS.get(`${key}:${dayKey}`) ?? 0;
  return {
    used,
    limit: dailyLimit,
    remaining: Math.max(0, dailyLimit - used),
    resetAt,
  };
}

export function checkCoachRateLimit(
  key: string,
  limit = 10,
  windowMs = 60_000,
  dailyLimit = DAILY_COACH_QUOTA,
): CoachRateLimitResult {
  const now = Date.now();
  const cutoff = now - windowMs;
  const { dayKey, resetAt, retryAfterSec: dailyRetryAfterSec } = getUtcDayWindow(now);

  if (COACH_BURST_BUCKETS.size > 500) {
    for (const [bucketKey, timestamps] of COACH_BURST_BUCKETS.entries()) {
      const fresh = timestamps.filter((t) => t > cutoff);
      if (fresh.length === 0) {
        COACH_BURST_BUCKETS.delete(bucketKey);
      } else {
        COACH_BURST_BUCKETS.set(bucketKey, fresh);
      }
    }
  }

  if (COACH_DAILY_BUCKETS.size > 1000) {
    for (const bucketKey of COACH_DAILY_BUCKETS.keys()) {
      if (!bucketKey.endsWith(`:${dayKey}`)) {
        COACH_DAILY_BUCKETS.delete(bucketKey);
      }
    }
  }

  const dailyBucketKey = `${key}:${dayKey}`;
  const usedToday = COACH_DAILY_BUCKETS.get(dailyBucketKey) ?? 0;
  if (usedToday >= dailyLimit) {
    return {
      allowed: false,
      reason: 'daily',
      retryAfterSec: dailyRetryAfterSec,
      quota: {
        used: usedToday,
        limit: dailyLimit,
        remaining: 0,
        resetAt,
      },
    };
  }

  const history = (COACH_BURST_BUCKETS.get(key) ?? []).filter((t) => t > cutoff);
  if (history.length >= limit) {
    const oldest = history[0] ?? now;
    const retryAfterSec = Math.max(1, Math.ceil((oldest + windowMs - now) / 1000));
    COACH_BURST_BUCKETS.set(key, history);
    return {
      allowed: false,
      reason: 'burst',
      retryAfterSec,
      quota: {
        used: usedToday,
        limit: dailyLimit,
        remaining: Math.max(0, dailyLimit - usedToday),
        resetAt,
      },
    };
  }

  history.push(now);
  COACH_BURST_BUCKETS.set(key, history);
  const nextUsed = usedToday + 1;
  COACH_DAILY_BUCKETS.set(dailyBucketKey, nextUsed);

  return {
    allowed: true,
    reason: null,
    retryAfterSec: 0,
    quota: {
      used: nextUsed,
      limit: dailyLimit,
      remaining: Math.max(0, dailyLimit - nextUsed),
      resetAt,
    },
  };
}
