import express from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.dirname(fileURLToPath(import.meta.url));
const isDev = process.argv.includes('--dev');
const port = Number(process.env.PORT) || 3000;

const app = express();
app.disable('x-powered-by');

if (isDev) {
  // Desarrollo: Vite funciona como middleware de Express (con recarga en caliente)
  const { createServer } = await import('vite');
  const vite = await createServer({ root, server: { middlewareMode: true }, appType: 'spa' });
  app.use(vite.middlewares);
} else {
  // Producción: Express sirve los archivos generados por "vite build"
  app.use(express.static(path.join(root, 'dist')));
}

// En Express 5, listen entrega los errores (p. ej. puerto ocupado) al callback
app.listen(port, (error) => {
  if (error) throw error;
  console.log(`Cliente MQTT en http://localhost:${port} (${isDev ? 'desarrollo' : 'producción'})`);
});
