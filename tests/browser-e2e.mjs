// Headless browser check of the built single-file game.
//
//   node tests/browser-e2e.mjs [outputDir]
//
// Loads dist/pixelworks.html, plays level 1 with real mouse drags, screenshots
// the result and fails if anything showed up in the console. Skips (exit 0)
// with a clear message when Playwright is not installed.

import { createRequire } from 'node:module';
import { existsSync } from 'node:fs';
import path from 'node:path';

const require = createRequire(import.meta.url);
const OUT_DIR = process.argv[2] || path.resolve('.');
const PAGE = 'file://' + path.resolve('dist/pixelworks.html');

function loadPlaywright() {
  const candidates = [
    'playwright',
    '/opt/node22/lib/node_modules/playwright',
    '/usr/local/lib/node_modules/playwright',
    '/usr/lib/node_modules/playwright',
  ];
  for (const c of candidates) {
    try { return require(c); } catch (e) { /* keep trying */ }
  }
  return null;
}

async function main() {
  if (!existsSync(path.resolve('dist/pixelworks.html'))) {
    console.error('dist/pixelworks.html fehlt — erst bauen.');
    process.exit(1);
  }
  const pw = loadPlaywright();
  if (!pw) {
    console.log('SKIP: Playwright ist in dieser Umgebung nicht installiert.');
    process.exit(0);
  }

  const browser = await pw.chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  const problems = [];
  page.on('console', (m) => {
    if (m.type() === 'error' || m.type() === 'warning') problems.push(m.type() + ': ' + m.text());
  });
  page.on('pageerror', (e) => problems.push('pageerror: ' + e.message));

  await page.goto(PAGE);
  await page.evaluate(() => window.localStorage.clear());
  await page.reload();
  await page.waitForFunction(() => !!window.PIXELWORKS, null, { timeout: 10000 });
  await page.waitForTimeout(300);

  const state0 = await page.evaluate(() => window.PIXELWORKS.state());
  assert(state0.level === 1, 'startet in Level 1, war ' + state0.level);
  assert(state0.buildings === 0, 'startet ohne eigene Gebäude');

  // --- drag a belt line from the miner to the sink -------------------------
  const a = await page.evaluate(() => window.PIXELWORKS.screenOf(7, 7));
  const b = await page.evaluate(() => window.PIXELWORKS.screenOf(13, 7));
  await page.mouse.move(a.x, a.y);
  await page.mouse.down();
  const steps = 24;
  for (let i = 1; i <= steps; i++) {
    await page.mouse.move(a.x + ((b.x - a.x) * i) / steps, a.y + ((b.y - a.y) * i) / steps);
  }
  await page.mouse.up();
  await page.waitForTimeout(150);

  const state1 = await page.evaluate(() => window.PIXELWORKS.state());
  assert(state1.buildings === 7, 'Ziehen legt 7 Bänder, gebaut wurden ' + state1.buildings);

  await page.screenshot({ path: path.join(OUT_DIR, 'pixelworks-level1-built.png') });

  // --- speed up and wait for the victory screen ---------------------------
  await page.keyboard.press('+');
  await page.keyboard.press('+');
  await page.waitForFunction(() => window.PIXELWORKS.state().won === true, null, { timeout: 30000 });
  await page.waitForTimeout(400);

  const overlay = await page.textContent('#overlay-card');
  assert(/Geschafft/.test(overlay), 'Siegesdialog erscheint');
  assert(/★★★/.test(overlay.replace(/\s/g, '')) || overlay.includes('★'), 'Sterne werden angezeigt');
  await page.screenshot({ path: path.join(OUT_DIR, 'pixelworks-level1-won.png') });

  const finalState = await page.evaluate(() => window.PIXELWORKS.state());
  console.log('Level 1 gewonnen bei Tick ' + finalState.tick + ', ' + finalState.delivered + ' geliefert.');

  // --- a few UX smoke checks ----------------------------------------------
  await page.click('#win-again');
  await page.waitForTimeout(200);
  assert((await page.evaluate(() => window.PIXELWORKS.state())).buildings === 0, 'Neustart leert die Karte');

  await page.keyboard.press('r');                                  // rotate
  await page.evaluate(() => window.PIXELWORKS.place('belt', 8, 7, 0));
  await page.waitForTimeout(60);
  assert((await page.evaluate(() => window.PIXELWORKS.state())).buildings === 1, 'Bauen per API');
  await page.keyboard.down('Control');
  await page.keyboard.press('z');                                  // undo (nothing on stack)
  await page.keyboard.up('Control');

  await page.click('#btn-help');
  await page.waitForTimeout(200);
  const help = await page.textContent('#overlay-card');
  assert(/Rezepte/.test(help), 'Hilfe zeigt das Rezeptbuch');
  await page.click('#help-close');

  await page.click('#btn-levels');
  await page.waitForTimeout(250);
  const levels = await page.textContent('#overlay-card');
  assert(/Sandkasten/.test(levels), 'Levelauswahl listet alle Level');
  await page.screenshot({ path: path.join(OUT_DIR, 'pixelworks-levelselect.png') });
  await page.click('#menu-close');

  // --- every level must load, render and simulate without errors -----------
  const ids = await page.evaluate(() => window.PIXELWORKS.levels);
  for (const id of ids) {
    await page.evaluate((lid) => {
      window.PIXELWORKS.app.loadLevel(lid, true);
      window.PIXELWORKS.tick(60);
    }, id);
    await page.waitForTimeout(70);
    const s = await page.evaluate(() => window.PIXELWORKS.state());
    assert(s.level === id, 'Level ' + id + ' geladen');
  }
  console.log('Alle ' + ids.length + ' Level laden und rendern fehlerfrei.');

  // --- erase drag ----------------------------------------------------------
  await page.evaluate(() => {
    window.PIXELWORKS.app.loadLevel(2, true);
    for (let x = 7; x <= 12; x++) window.PIXELWORKS.place('belt', x, 8, 0);
  });
  await page.waitForTimeout(80);
  assert((await page.evaluate(() => window.PIXELWORKS.state())).buildings === 6, 'sechs Bänder gebaut');
  await page.keyboard.press('x');                                   // erase mode
  const e0 = await page.evaluate(() => window.PIXELWORKS.screenOf(7, 8));
  const e1 = await page.evaluate(() => window.PIXELWORKS.screenOf(12, 8));
  await page.mouse.move(e0.x, e0.y);
  await page.mouse.down();
  for (let i = 1; i <= 20; i++) {
    await page.mouse.move(e0.x + ((e1.x - e0.x) * i) / 20, e0.y);
  }
  await page.mouse.up();
  await page.waitForTimeout(120);
  assert((await page.evaluate(() => window.PIXELWORKS.state())).buildings === 0, 'Abriss-Zug räumt die Linie');
  await page.keyboard.down('Control');
  await page.keyboard.press('z');
  await page.keyboard.up('Control');
  await page.waitForTimeout(120);
  assert((await page.evaluate(() => window.PIXELWORKS.state())).buildings === 6, 'Strg+Z stellt sie wieder her');

  await page.waitForTimeout(200);
  await browser.close();

  if (problems.length) {
    console.error('Konsolenmeldungen:');
    for (const p of problems) console.error('  ' + p);
    process.exit(1);
  }
  console.log('Browser-Check bestanden, keine Konsolenfehler. Screenshots in ' + OUT_DIR);
}

function assert(cond, msg) {
  if (!cond) {
    console.error('FEHLER: ' + msg);
    process.exitCode = 1;
    throw new Error(msg);
  }
}

main().catch((e) => {
  console.error(e && e.stack ? e.stack : e);
  process.exit(1);
});
