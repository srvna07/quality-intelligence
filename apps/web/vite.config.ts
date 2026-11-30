import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import { z } from 'zod';

const webEnvSchema = z.object({
  WEB_PORT: z.coerce.number().int().positive(),
});

export default defineConfig(({ mode }) => {
  const { WEB_PORT } = webEnvSchema.parse(loadEnv(mode, process.cwd(), 'WEB_'));
  const server = { port: WEB_PORT, strictPort: true };

  return {
    plugins: [react()],
    server,
    preview: server,
    resolve: {
      dedupe: ['react', 'react-dom', '@mui/material', '@emotion/react', '@emotion/styled'],
    },
  };
});
