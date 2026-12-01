import { defineConfig } from 'vitest/config';
import swc from 'unplugin-swc';

export default defineConfig({
  test: {
    globals: true,
    environment: 'node',
    include: ['test/smoke/**/*.smoke-spec.ts'],
    testTimeout: 180000,
  },
  plugins: [swc.vite({ module: { type: 'es6' } })],
});
