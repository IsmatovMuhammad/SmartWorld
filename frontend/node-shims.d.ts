// Minimal typings for the Node built-ins used by vite.config.ts (@types/node is not installed).
declare module 'node:fs' {
  export function existsSync(path: string): boolean;
  export function readFileSync(path: string): Uint8Array;
}
