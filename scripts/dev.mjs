// `npm run dev`: serve the interface with hot reload and open the app on it.
import { spawn } from 'node:child_process';
import electron from 'electron';
import { createServer } from 'vite';

const server = await createServer();
await server.listen();

const app = spawn(electron, ['.', ...process.argv.slice(2)], {
  stdio: 'inherit',
  env: { ...process.env, DEV_SERVER_URL: server.resolvedUrls.local[0] },
});

app.on('close', async (code) => {
  await server.close();
  process.exit(code ?? 0);
});
