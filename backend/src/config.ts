import { z } from 'zod';

const schema = z.object({
  DATABASE_URL: z.string().min(1, 'DATABASE_URL is required'),
  PORT: z.coerce.number().int().positive().default(3000),
  PRICE_PER_LITRE_TZS: z.coerce.number().positive().default(2),
  LOW_BALANCE_THRESHOLD_TZS: z.coerce.number().nonnegative().default(5000),
  OFFLINE_AFTER_HOURS: z.coerce.number().positive().default(24),
  APP_TIMEZONE: z.string().min(1).default('Africa/Dar_es_Salaam'),
});

export type Config = z.infer<typeof schema>;

export function loadConfig(env: NodeJS.ProcessEnv = process.env): Config {
  const parsed = schema.safeParse(env);
  if (!parsed.success) {
    const problems = parsed.error.issues
      .map((issue) => `  - ${issue.path.join('.')}: ${issue.message}`)
      .join('\n');
    throw new Error(
      `Invalid environment configuration:\n${problems}\nCopy .env.example to .env and check the values.`,
    );
  }
  return parsed.data;
}