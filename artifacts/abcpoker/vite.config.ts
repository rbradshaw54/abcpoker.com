import path from 'path';
import { defineConfig } from 'vite';

const port = Number(process.env.PORT);
const basePath = process.env.BASE_PATH;

if (!port || !basePath) {
  throw new Error('PORT and BASE_PATH environment variables are required.');
}

// The site is plain HTML, CSS and JavaScript (see public/); Vite only serves it.
export default defineConfig({
  base: basePath,
  root: path.resolve(import.meta.dirname),
  build: {
    outDir: path.resolve(import.meta.dirname, 'dist/public'),
    emptyOutDir: true,
  },
  server: { port, strictPort: true, host: '0.0.0.0', allowedHosts: true },
  preview: { port, host: '0.0.0.0', allowedHosts: true },
});
