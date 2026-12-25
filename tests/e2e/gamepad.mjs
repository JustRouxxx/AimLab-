import { check, launch, open, ready } from './helpers.mjs';

/**
 * Parcours complet à la manette, dans les conditions d'Edge sur Xbox :
 * agent utilisateur Xbox, écran 1080p, aucune souris, aucun clavier.
 */
const browser = await launch();
const page = await open(browser, {
  context: { viewport: { width: 1920, height: 1080 }, userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64; Xbox; Xbox Series X) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36 Edge/44.18363.8131' },
  init: () => {
    const pad = { id: 'Xbox Controller', index: 0, connected: true, mapping: 'standard', timestamp: 0, axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, touched: false, value: 0 })) };
    window.__pad = pad;
    Object.defineProperty(navigator, 'getGamepads', { value: () => [pad, null, null, null] });
    Object.defineProperty(Navigator.prototype, 'gamepadInputEmulation', { configurable: true, get: () => window.__emu ?? 'mouse', set: (v) => (window.__emu = v) });
  },
});
const set = (i, v) => page.evaluate(([i, v]) => (window.__pad.buttons[i] = { pressed: v > 0, touched: v > 0, value: v }), [i, v]);
const press = async (i, hold = 130) => {
  await set(i, 1);
  await page.waitForTimeout(hold);
  await set(i, 0);
  await page.waitForTimeout(170);
};
const axes = (...a) => page.evaluate((a) => (window.__pad.axes = a), a);
const focus = () => page.evaluate(() => document.activeElement?.textContent?.trim().slice(0, 30));
const eng = (f) => page.evaluate(f);
const A = 0, B = 1, RB = 5, LT = 6, RT = 7, MENU = 9, L3 = 10, UP = 12, DOWN = 13, RIGHT = 15;

check((await eng(() => window.__emu)) === 'gamepad', 'l’émulation souris de la Xbox est désactivée');
await press(DOWN);
check((await focus()) === 'Play', 'le premier appui place le focus sur PLAY');
await press(A);
check(await page.getByRole('heading', { name: 'Flick Shots' }).isVisible(), 'A ouvre la page Jouer');
await press(RB);
check(await page.getByRole('heading', { name: /VESPER/i }).waitFor({ timeout: 4000 }).then(() => true, () => false), 'RB passe à l’onglet suivant');
await press(B);
check(await page.getByRole('button', { name: 'Play', exact: true }).isVisible(), 'B revient à l’accueil');
await press(DOWN);
await press(A);
// Descend jusqu'au bouton de lancement.
let found = false;
for (let i = 0; i < 24 && !found; i++) {
  await press(i % 5 === 4 ? RIGHT : DOWN, 60);
  found = (await focus()) === 'Lancer l’entraînement';
}
check(found, 'le bouton de lancement est atteignable à la croix');
await press(A);
await ready(page);
await page.waitForTimeout(300);
await press(A);
await page.waitForFunction(() => window.__engine.status === 'running', null, { timeout: 8000 });
check(true, 'A démarre l’entraînement');
check(!(await eng(() => document.pointerLockElement)), 'aucune capture de souris requise');

const z0 = await eng(() => window.__engine.move.z);
await axes(0, -1, 0, 0);
await press(L3);
await page.waitForFunction(() => window.__engine.move.sprinting, null, { timeout: 4000 }).then(() => check(true, 'L3 déclenche le sprint'), () => check(false, 'L3 déclenche le sprint'));
await set(B, 1);
await page.waitForFunction(() => window.__engine.move.state === 'slide', null, { timeout: 4000 }).then(() => check(true, 'B en sprint déclenche la glissade'), () => check(false, 'B en sprint déclenche la glissade'));
await set(B, 0);
check(await eng((z) => window.__engine.move.z < z - 0.5, z0) || (await eng(() => window.__engine.move.z)) < z0 - 0.5, 'le stick gauche déplace le joueur');
await axes(0, 0, 0, 0);
await page.waitForTimeout(500);
const yaw = await eng(() => window.__engine.cam.yaw);
await axes(0, 0, 0.8, 0);
await page.waitForTimeout(400);
await axes(0, 0, 0, 0);
check((await eng(() => window.__engine.cam.yaw)) < yaw - 0.1, 'le stick droit tourne la caméra vers la droite');
await set(LT, 1);
await page.waitForTimeout(700);
check((await eng(() => window.__engine.weapon.ads)) === 1, 'LT vise');
const shots = await eng(() => window.__engine.tracker.shots);
await set(RT, 1);
await page.waitForTimeout(500);
await set(RT, 0);
await set(LT, 0);
check((await eng(() => window.__engine.tracker.shots)) > shots, 'RT tire');
await press(MENU);
check((await eng(() => window.__engine.status)) === 'paused', 'Menu met en pause');
await press(DOWN);
await press(B);
check(await page.getByRole('heading', { name: 'Flick Shots' }).isVisible(), 'B quitte l’entraînement');
await page.waitForTimeout(500); // au-delà du délai anti-doublon de B
await page.goBack().catch(() => undefined);
await page.waitForTimeout(450);
check(await page.getByRole('button', { name: 'Play', exact: true }).isVisible(), 'le bouton Retour du navigateur reste dans l’application');
check(page.errors.length === 0, `aucune erreur console ${page.errors.join(' / ')}`);
await browser.close();
