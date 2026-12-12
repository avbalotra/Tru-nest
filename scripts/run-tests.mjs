// Tiny dev-only test runner: npm test
// Loads every src/**/*.test.ts through Vite (so TypeScript and extensionless
// imports just work) and runs the functions each file exports as `tests`.
import { readdirSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { createServer } from 'vite';

function findTests(dir) {
  return readdirSync(dir).flatMap(name => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return findTests(path);
    return /\.test\.tsx?$/.test(name) ? [path] : [];
  });
}

const only = process.argv[2];
const files = findTests('src').filter(f => !only || f.includes(only));
const server = await createServer({
  server: { middlewareMode: true, hmr: false, ws: false },
  logLevel: 'error',
  optimizeDeps: { noDiscovery: true },
});

let passed = 0;
let failed = 0;
try {
  for (const file of files) {
    const mod = await server.ssrLoadModule('/' + relative('.', file));
    console.log(`\n${file}`);
    for (const [name, fn] of Object.entries(mod.tests || {})) {
      const started = Date.now();
      try {
        await fn();
        passed++;
        console.log(`  ✓ ${name} (${Date.now() - started}ms)`);
      } catch (err) {
        failed++;
        console.log(`  ✗ ${name}\n    ${String(err?.stack || err).split('\n').slice(0, 6).join('\n    ')}`);
      }
    }
  }
} finally {
  await server.close();
}
console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
