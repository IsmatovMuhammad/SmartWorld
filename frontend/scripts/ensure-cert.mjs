// Exports the ASP.NET Core development certificate as PEM files for the Vite dev server,
// so the frontend (https://localhost:5173) and the API (https://localhost:7067) share one trusted cert.
// Runs before `npm run dev`; does nothing when the files already exist.
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const dir = fileURLToPath(new URL('../.cert/', import.meta.url));
const pem = fileURLToPath(new URL('../.cert/localhost.pem', import.meta.url));
const key = fileURLToPath(new URL('../.cert/localhost.key', import.meta.url));

if (existsSync(pem) && existsSync(key)) process.exit(0);

mkdirSync(dir, { recursive: true });
try {
  execFileSync('dotnet', ['dev-certs', 'https', '--export-path', pem, '--format', 'Pem', '--no-password'], {
    stdio: 'inherit',
  });
  console.log('HTTPS dev certificate exported to frontend/.cert/');
} catch {
  console.warn('Could not export the HTTPS dev certificate (is the .NET SDK installed?). The dev server will use HTTP.');
}
