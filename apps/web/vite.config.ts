import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import { z } from 'zod';

const VENDOR_CHUNKS: Record<string, RegExp> = {
  react: /node_modules[\/](react|react-dom|react-router|react-router-dom|scheduler|@remix-run)[\/]/,
  mui: /node_modules[\/](@mui|@emotion)[\/]/,
  editor: /node_modules[\/](@codemirror|@lezer|@uiw|crelt|style-mod|w3c-keyname)[\/]/,
  markdown: /node_modules[\/](react-markdown|remark-|rehype-|micromark|mdast-|hast-|unified|vfile)/,
};

const vendorChunk = (id: string) =>
  Object.entries(VENDOR_CHUNKS).find(([, pattern]) => pattern.test(id))?.[0];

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
    build: {
      rollupOptions: { output: { manualChunks: vendorChunk } },
    },
    resolve: {
      dedupe: ['react', 'react-dom', '@mui/material', '@emotion/react', '@emotion/styled'],
    },
  };
});
