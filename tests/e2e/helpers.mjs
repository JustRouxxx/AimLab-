import { createRequire } from 'node:module';

/** Playwright du projet s'il existe, sinon celui de la machine. */
const load = () => {
  for (const from of [import.meta.url, 'file:///']) {
    try {
      return createRequire(from)('playwright');
    } catch {
      /* essai suivant */
    }
  }
  throw new Error('Playwright introuvable : npm i -D playwright && npx playwright install chromium');
};
export const { chromium } = load();
export const URL_BASE = process.env.APP_URL ?? 'http://localhost:4173/';

export const launch = () => chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });

export function check(ok, label) {
  console.log(`${ok ? '  ok  ' : ' FAIL '} ${label}`);
  if (!ok) process.exitCode = 1;
}

/** Ouvre l'application avec un profil et des réglages choisis. */
export async function open(browser, { context = {}, loadout = {}, settings = {}, profile = {}, init } = {}) {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 }, ...context });
  const page = await ctx.newPage();
  page.errors = [];
  page.on('pageerror', (e) => page.errors.push(e.message));
  page.on('console', (m) => m.type() === 'error' && page.errors.push(m.text()));
  if (init) await page.addInitScript(init);
  await page.addInitScript(
    ([p, s]) => {
      if (localStorage.getItem('seeded')) return;
      localStorage.setItem('seeded', '1');
      localStorage.setItem('vantage.profile', JSON.stringify({ state: p, version: 1 }));
      localStorage.setItem('vantage.settings', JSON.stringify({ state: { settings: s }, version: 1 }));
    },
    [
      { loadout: { mode: 'flick', env: 'range', weapon: 'sp46', difficulty: 'regular', ...loadout }, ...profile },
      { ...settings, ui: { unlockAll: true, ...settings.ui }, graphics: { quality: 'low', adaptiveResolution: false, ...settings.graphics }, gameplay: { countdown: false, ...settings.gameplay } },
    ],
  );
  await page.goto(`${URL_BASE}?debug`);
  return page;
}

export const ready = (page) => page.waitForFunction(() => window.__engine?.status === 'ready', null, { timeout: 60000 });

/**
 * Joueur automatique. Il envoie de vrais événements souris, convertis avec la
 * formule de sensibilité documentée : si elle était fausse, il raterait tout.
 */
export const autopilot = (page, { fire = true } = {}) =>
  page.evaluate((shoot) => {
    const e = window.__engine;
    const K = (0.0066 * Math.PI) / 180;
    const send = (type, o) => document.dispatchEvent(new MouseEvent(type, { bubbles: true, ...o }));
    let down = false;
    window.__bot = { frames: 0 };
    let prev = null;
    const tick = () => {
      if (e.status === 'ended') return;
      requestAnimationFrame(tick);
      if (e.status !== 'running') return;
      window.__bot.frames++;
      if (down) {
        send('mouseup', { button: 0 });
        down = false;
      }
      const t = [...e.targets.active][0];
      if (!t) return;
      const p = t.aimPoint(t.pos.clone());
      // Anticipe d'une image le déplacement de la cible.
      const seen = p.clone();
      if (prev?.t === t) p.add(p.clone().sub(prev.p));
      prev = { t, p: seen };
      const dx = p.x - e.cam.x;
      const dy = p.y - e.cam.y;
      const dz = p.z - e.cam.z;
      const yaw = Math.atan2(-dx, -dz);
      const pitch = Math.atan2(dy, Math.hypot(dx, dz));
      const ey = Math.atan2(Math.sin(yaw - e.cam.aimYaw), Math.cos(yaw - e.cam.aimYaw));
      const ep = pitch - e.cam.aimPitch;
      send('mousemove', { movementX: -ey / K / 6, movementY: -ep / K / 6 });
      // Cible mobile : le clic part avec la correction ; cible fixe : une fois aligné.
      if (shoot && Math.hypot(ey, ep) < (e.config.health === 0 || e.config.speed ? 1 : 0.02)) {
        send('mousedown', { button: 0 });
        down = true;
      }
    };
    tick();
  }, fire);
