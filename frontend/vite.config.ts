import { existsSync, readFileSync } from 'node:fs';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

declare const process: { env: Record<string, string | undefined> };

// The ASP.NET Core dev certificate, exported by scripts/ensure-cert.mjs (runs before `npm run dev`).
// Paths are relative to the frontend folder, where npm runs Vite.
const certFile = '.cert/localhost.pem';
const keyFile = '.cert/localhost.key';
const https = existsSync(certFile) && existsSync(keyFile) ? { cert: readFileSync(certFile, 'utf8'), key: readFileSync(keyFile, 'utf8') } : undefined;

export default defineConfig({
  plugins: [react(), tailwindcss()],
  // PGlite (PostgreSQL in the browser, for the lesson terminal) loads its own WebAssembly files; Vite must not pre-bundle it.
  optimizeDeps: { exclude: ['@electric-sql/pglite'] },
  server: {
    port: 5173,
    https,
    proxy: {
      '/api': {
        target: process.env.VITE_BACKEND_URL || 'https://localhost:7067',
        changeOrigin: true,
        // The local dev certificate is self-signed.
        secure: false,
      },
    },
  },
});
