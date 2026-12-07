import { z } from 'zod';

export const METER_STATUSES = ['ok', 'low_balance', 'offline', 'leak'] as const;

export const idParams = z.object({
  id: z
    .string()
    .regex(/^[1-9]\d{0,14}$/, 'The id must be a positive whole number')
    .transform(Number),
});

export const listQuery = z.object({
  search: z.string().trim().max(100).optional(),
  status: z.enum(METER_STATUSES).optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(10),
});

const calendarDate = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Use the format YYYY-MM-DD')
  .refine((value) => {
    const parsed = new Date(`${value}T00:00:00Z`);
    return !Number.isNaN(parsed.getTime()) && parsed.toISOString().startsWith(value);
  }, 'This is not a real calendar date');

export const MAX_CONSUMPTION_DAYS = 92;

export const consumptionQuery = z
  .object({ from: calendarDate, to: calendarDate })
  .superRefine((value, ctx) => {
    if (value.from > value.to) {
      ctx.addIssue({ code: 'custom', path: ['from'], message: '"from" must not be after "to"' });
      return;
    }
    const days = (Date.parse(value.to) - Date.parse(value.from)) / 86_400_000 + 1;
    if (days > MAX_CONSUMPTION_DAYS) {
      ctx.addIssue({
        code: 'custom',
        path: ['to'],
        message: `The range must be at most ${MAX_CONSUMPTION_DAYS} days`,
      });
    }
  });

export const readingBody = z.object({
  // ISO 8601 with an explicit offset or Z, for example 2026-12-07T10:00:00Z
  recorded_at: z.string().datetime({ offset: true }),
  litres_total: z.number().finite().min(0).max(100_000_000_000),
});

export const MAX_TOPUP_TZS = 10_000_000;

export const topupBody = z.object({
  amount_tzs: z.number().int('Enter a whole number of shillings').positive('Amount must be above 0').max(MAX_TOPUP_TZS),
});