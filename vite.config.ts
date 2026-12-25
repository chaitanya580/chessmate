import { defineConfig, loadEnv, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import { fileURLToPath } from 'node:url';

/** Serves api/coach.ts during `npm run dev` exactly as Vercel does in production. */
function apiDev(): Plugin {
  return {
    name: 'chessmate-api-dev',
    configureServer(server) {
      server.middlewares.use('/api/coach', async (req, res) => {
        try {
          const mod = await server.ssrLoadModule('/api/coach.ts');
          const chunks: Buffer[] = [];
          for await (const c of req) chunks.push(c as Buffer);
          const request = new Request(`http://localhost${req.url ?? ''}`, {
            method: req.method,
            headers: req.headers as Record<string, string>,
            body: req.method === 'POST' ? Buffer.concat(chunks) : undefined,
          });
          const handler = req.method === 'POST' ? mod.POST : mod.GET;
          const response: Response = await handler(request);
          res.statusCode = response.status;
          response.headers.forEach((v, k) => res.setHeader(k, v));
          res.end(await response.text());
        } catch (e) {
          res.statusCode = 500;
          res.end(JSON.stringify({ error: String(e) }));
        }
      });
    },
  };
}

export default defineConfig(({ mode }) => {
  Object.assign(process.env, loadEnv(mode, process.cwd(), ''));
  return {
    plugins: [react(), apiDev()],
    // Use the package's source directly, so the app never needs it built first.
    resolve: { alias: { 'chess-move-explainer': fileURLToPath(new URL('./packages/chess-move-explainer/src/index.ts', import.meta.url)) } },
  };
});
