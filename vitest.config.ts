import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    fileParallelism: false,
    include: ['server/**/*.test.ts', 'src/**/*.test.ts'],
  },
});
