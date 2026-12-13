import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  plugins: [react()],
  // Honour the `@/*` alias from tsconfig.json.
  resolve: { tsconfigPaths: true },
  test: {
    environment: 'jsdom',
    setupFiles: ['tests/setup.ts'],
    // Only unit/component tests; Playwright specs live in e2e/ and must not be collected here.
    include: ['tests/**/*.test.{ts,tsx}'],
    // The scaffold ships before the first unit test lands (T-2).
    passWithNoTests: true,
    coverage: {
      provider: 'v8',
      include: ['src/**'],
    },
  },
});
