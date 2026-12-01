import { USAGE_ERRORS, USAGE_LIMITS, type UsageKind } from '@config/data_config';
import type { PrismaClient } from '@/generated/prisma/client';

const MINUTE_MS = 60_000;
const DAY_MS = 24 * 60 * MINUTE_MS;

/** Which limit a count breaks, if any. Pure, so the rule is unit-tested. */
export function usageVerdict(
  kind: UsageKind,
  lastMinute: number,
  lastDay: number,
  limits = USAGE_LIMITS[kind],
): string | null {
  if (lastDay >= limits.perDay) return USAGE_ERRORS.perDay(kind, limits.perDay);
  if (lastMinute >= limits.perMinute) return USAGE_ERRORS.perMinute(kind, limits.perMinute);
  return null;
}

/**
 * Rate limits and daily caps, counted in the database so they hold across every serverless
 * instance. `claim` checks the limits and, when there's room, records the request in one step.
 */
export function createUsageGuard(db: PrismaClient, ownerId: string, now = () => Date.now()) {
  return {
    /** Records a request of `kind`, or returns the message for the limit it would break. */
    async claim(
      kind: UsageKind,
      detail: { provider?: string; modelId?: string } = {},
    ): Promise<{ ok: true } | { ok: false; error: string }> {
      const at = now();
      const [lastMinute, lastDay] = await Promise.all([
        db.usageEvent.count({
          where: { ownerId, kind, createdAt: { gte: new Date(at - MINUTE_MS) } },
        }),
        db.usageEvent.count({
          where: { ownerId, kind, createdAt: { gte: new Date(at - DAY_MS) } },
        }),
      ]);
      const error = usageVerdict(kind, lastMinute, lastDay);
      if (error) return { ok: false, error };
      await db.usageEvent.create({
        data: { ownerId, kind, provider: detail.provider, modelId: detail.modelId },
      });
      return { ok: true };
    },

    /** Requests of each kind in the last 24 hours (Settings → Storage shows them). */
    async today(): Promise<Record<UsageKind, number>> {
      const since = new Date(now() - DAY_MS);
      const rows = await db.usageEvent.groupBy({
        by: ['kind'],
        where: { ownerId, createdAt: { gte: since } },
        _count: { _all: true },
      });
      const counts = { generate: 0, copy: 0, upload: 0 } as Record<UsageKind, number>;
      for (const row of rows) counts[row.kind as UsageKind] = row._count._all;
      return counts;
    },
  };
}

export type UsageGuard = ReturnType<typeof createUsageGuard>;
