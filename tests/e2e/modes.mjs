import { autopilot, check, launch, open, ready } from './helpers.mjs';

/** Joue chaque mode de bout en bout, avec de vrais événements souris. */
const browser = await launch();
const MODES = [
  ['flick', 'range'], ['tracking', 'urban'], ['switching', 'cqb'], ['micro', 'range'],
  ['reaction', 'cqb'], ['movement', 'advanced'], ['custom', 'urban'],
];
const only = process.argv[2]?.split(',');

async function play([mode, env]) {
  const page = await open(browser, { context: { viewport: { width: 640, height: 360 } }, loadout: { mode, env } });
  await page.getByText('Reprendre l’entraînement').click();
  await ready(page);
  await page.evaluate(() => (window.__engine.config.duration = 9));
  await page.getByRole('button', { name: 'Commencer' }).click();
  await page.waitForFunction(() => window.__engine.status === 'running');
  const locked = await page.evaluate(() => !!document.pointerLockElement);
  await autopilot(page);
  await page.waitForFunction(() => window.__engine.status === 'ended', null, { timeout: 60000 });
  await page.getByRole('button', { name: 'Rejouer' }).waitFor();
  const r = await page.evaluate(() => JSON.parse(localStorage.getItem('vantage.profile')).state.sessions.at(-1));
  const shown = await page.locator('h1').innerText();
  const m = `${mode} (${env})`;
  console.log(`\n${m} score ${r.score}, tirs ${r.hits}/${r.shots}, élim. ${r.kills}, suivi ${r.tracking}, réaction ${r.reaction}`);
  check(locked, 'le pointeur est capturé');
  check(r.score > 0 && shown.replace(/\D/g, '') === String(r.score), 'le score affiché est celui enregistré');
  check(r.accuracy === (r.shots ? Math.round((r.hits / r.shots) * 1000) / 10 : null), 'la précision correspond aux tirs');
  if (mode === 'tracking' || mode === 'movement') check(r.tracking > 50, 'le suivi mesure le temps sur la cible');
  else check(r.kills > 1 && r.accuracy > 60, 'les cibles apparaissent, sont touchées et tombent');
  if (mode === 'reaction') check(r.reaction > 0 && r.reaction < 1500, 'le temps de réaction est mesuré');
  check(page.errors.length === 0, `aucune erreur console ${page.errors.slice(0, 2).join(' / ')}`);
  await page.context().close();
}

const queue = MODES.filter(([m]) => !only || only.includes(m));
await Promise.all([0, 1].map(async () => {
  while (queue.length) await play(queue.shift());
}));
await browser.close();
