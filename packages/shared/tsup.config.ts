import { defineConfig } from 'tsup';

export default defineConfig({
  entry: {
    index: 'src/index.ts',
    'types/index': 'src/types/index.ts',
    'tokens/index': 'src/tokens/index.ts',
  },
  format: ['cjs', 'esm'],
  dts: true,
  clean: false,
  splitting: true,
  treeshake: true,
  external: ['react', '@mui/material', '@emotion/react', '@emotion/styled', 'zod'],
});
