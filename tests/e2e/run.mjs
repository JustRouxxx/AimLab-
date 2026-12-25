import { spawn } from 'node:child_process';

/** Lance le site compilé puis toutes les suites. Usage : npm run build && npm run e2e */
const run = (cmd, args) => new Promise((done) => spawn(cmd, args, { stdio: 'inherit' }).on('exit', (c) => done(c ?? 1)));
const server = spawn('npx', ['vite', 'preview', '--port', '4173', '--strictPort'], { stdio: 'ignore', detached: true });
await new Promise((r) => setTimeout(r, 1500));
let failed = 0;
for (const suite of ['menus', 'gamepad', 'touch', 'modes']) {
  console.log(`\n=== ${suite}`);
  if (await run('node', [`tests/e2e/${suite}.mjs`])) failed++;
}
process.kill(-server.pid);
console.log(failed ? `\n${failed} suite(s) en échec` : '\nToutes les suites passent');
process.exit(failed ? 1 : 0);
