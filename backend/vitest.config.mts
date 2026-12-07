import { defineConfig } from 'vitest/config';

// Load ../.env for local runs. In CI there is no file; real environment variables are used.
try {
  process.loadEnvFile('../.env');
} catch {
  // no .env file, that is fine
}

export default defineConfig({
  test: {
    include: ['tests/**/*.test.ts'],
    globalSetup: ['tests/globalSetup.ts'],
    // All test files share one database, so they must run one after another.
    fileParallelism: false,
    testTimeout: 20_000,
  },
});