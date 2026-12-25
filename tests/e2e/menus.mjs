import { readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { check, launch, open, ready } from './helpers.mjs';

/** Réglages, sauvegardes, personnalisation et coût processeur de la boucle. */
const browser = await launch();
const page = await open(browser, { settings: { ui: { unlockAll: false } } });
const saved = () => page.evaluate(() => JSON.parse(localStorage.getItem('vantage.settings')).state.settings);
const tab = (n) => page.getByRole('button', { name: n, exact: true }).first().click();

// Environnements verrouillés au niveau 1
await tab('Play');
check(await page.getByRole('button', { name: /Advanced Training/ }).isDisabled(), 'un environnement avancé est verrouillé au niveau 1');

// Réglages persistants
await tab('Réglages');
await page.getByRole('slider', { name: 'Sensibilité horizontale' }).fill('12.5');
await page.getByRole('radio', { name: 'VALORANT' }).click();
await page.getByLabel('Sensibilité dans ce jeu').fill('0,5');
await page.getByRole('button', { name: 'Appliquer' }).click();
check((await saved()).look.sensX === 5.3, 'conversion VALORANT 0,5 → 5,30');
await tab('Caméra');
await page.getByRole('slider', { name: 'Champ de vision (FOV)' }).fill('115');
await tab('Interface');
await page.getByRole('radio', { name: 'Bleu' }).click();
await page.getByRole('switch', { name: /Débloquer tous/ }).click();
await page.getByRole('button', { name: 'Masquer Dernières sessions' }).click();
await page.getByRole('button', { name: 'Monter Niveau' }).click();
await page.reload();
const s = await saved();
check(s.camera.fov === 115 && s.look.sensX === 5.3, 'les réglages survivent au rechargement');
check((await page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--accent').trim())) === '#3e8ed0', 'la couleur d’accent est appliquée');
check((await page.getByText('Dernières sessions').count()) === 0, 'un module masqué disparaît de l’accueil');
check(s.ui.widgets.findIndex((w) => w.id === 'level') === 3, 'l’ordre des modules est modifié');

// Export puis import
await tab('Réglages');
await tab('Données');
const dl = page.waitForEvent('download');
await page.getByRole('button', { name: 'Tout exporter' }).click();
const file = join(tmpdir(), 'vantage-test.json');
await (await dl).saveAs(file);
const data = JSON.parse(readFileSync(file, 'utf8'));
check(data.app === 'vantage' && data.settings.camera.fov === 115, 'l’export contient les réglages');
data.settings.camera.fov = 90;
writeFileSync(file, JSON.stringify(data));
await page.setInputFiles('input[type=file]', file);
await page.getByRole('status').getByText('Importé').waitFor();
check((await saved()).camera.fov === 90, 'l’import restaure les réglages');
writeFileSync(file, 'pas du json');
await page.setInputFiles('input[type=file]', file);
check(await page.getByText('Import impossible').waitFor({ timeout: 3000 }).then(() => true, () => false), 'un fichier invalide est refusé avec un message');

// Réglages en direct et coût de la boucle (hors carte graphique)
await page.getByRole('button', { name: 'Accueil' }).click();
await tab('Play');
await page.getByRole('button', { name: 'Lancer l’entraînement' }).click();
await ready(page);
await page.getByRole('button', { name: 'Réglages en direct' }).click();
await tab('Déplacement');
await page.getByRole('slider', { name: 'Vitesse de déplacement' }).fill('7');
check((await page.evaluate(() => window.__engine.move.tuning.runSpeed)) === 7, 'un réglage modifié en pause agit aussitôt');
await page.getByRole('button', { name: 'Fermer' }).click();
await page.getByRole('button', { name: 'Commencer' }).click();
await page.waitForFunction(() => window.__engine.status === 'running');
// Un flick de 10 000 counts en un seul événement doit passer en entier.
const turned = await page.evaluate(async () => {
  const e = window.__engine;
  const move = (movementX) => document.dispatchEvent(new MouseEvent('mousemove', { movementX }));
  move(1);
  await new Promise((r) => setTimeout(r, 400));
  const from = e.cam.yaw;
  move(10000);
  await new Promise((r) => setTimeout(r, 400));
  return ((from - e.cam.yaw) * 180) / Math.PI;
});
check(Math.abs(turned - 10000 * 0.0066 * 5.3) < 0.1, `un flick extrême n’est pas tronqué (${turned.toFixed(1)}°)`);
const cost = await page.evaluate(() => {
  const e = window.__engine;
  cancelAnimationFrame(e.raf);
  const t = performance.now();
  for (let i = 0; i < 1200; i++) e.step(1 / 120);
  return (performance.now() - t) / 1200;
});
console.log(`       logique de jeu : ${cost.toFixed(3)} ms par image`);
check(cost < 1, 'la logique de jeu coûte moins de 1 ms par image');
const g = await page.evaluate(() => window.__engine.stats());
check(g.calls < 60 && g.triangles < 150000, `scène légère : ${g.calls} appels de dessin, ${g.triangles} triangles`);
check(page.errors.length === 0, `aucune erreur console ${page.errors.join(' / ')}`);
await browser.close();
