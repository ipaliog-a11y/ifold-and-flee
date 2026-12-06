import { chromium } from 'playwright';
import { mkdir } from 'node:fs/promises';

const base = process.env.FOLD_URL ?? 'http://127.0.0.1:4173';
const out = process.env.FOLD_SHOTS ?? '/tmp/fold-shots';
await mkdir(out, { recursive: true });

const browser = await chromium.launch({
  channel: 'chrome',
  headless: true,
  args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist'],
});

const errors = [];

async function shoot(page, name) {
  await page.screenshot({ path: `${out}/${name}.png` });
}

async function playLevelOne(page) {
  await page.goto(base, { waitUntil: 'networkidle' });
  await page.waitForSelector('[data-begin]');
  await shoot(page, '01-title');
  await page.click('[data-begin]');
  await page.waitForTimeout(500);
  await shoot(page, '02-sheet1');
  await page.keyboard.press('1');
  await page.waitForTimeout(180);
  await shoot(page, '02b-folding');
  await page.waitForTimeout(900);
  await shoot(page, '02c-folded');
  const keys = ['ArrowUp', 'ArrowUp', 'ArrowRight', 'ArrowRight', 'ArrowUp', 'ArrowUp'];
  for (const key of keys) {
    await page.keyboard.press(key);
    await page.waitForTimeout(80);
  }
  await page.waitForSelector('[data-status="win"]', { timeout: 4000 });
  await page.waitForTimeout(500);
  await shoot(page, '03-win');
}

const desktop = await browser.newPage({ viewport: { width: 1280, height: 800 } });
desktop.on('pageerror', (error) => errors.push(`desktop: ${error.message}`));
desktop.on('console', (msg) => {
  if (msg.type() === 'error') errors.push(`desktop console: ${msg.text()}`);
});
await playLevelOne(desktop);

await desktop.click('[data-next]');
await desktop.waitForTimeout(400);
const title = await desktop.locator('[data-level-title]').innerText();
if (!title.includes('One Sheet')) throw new Error(`Expected sheet 2, saw ${title}`);
await desktop.keyboard.press('1');
await desktop.keyboard.press('z');
await desktop.waitForTimeout(200);
const note = await desktop.locator('[data-note]').innerText();
if (!/lifts back/i.test(note)) throw new Error(`Undo note missing: ${note}`);

await desktop.click('[data-mute]');
const muted = await desktop.locator('[data-mute]').getAttribute('aria-pressed');
if (muted !== 'false') throw new Error(`Mute toggle did not turn sound off: ${muted}`);
await desktop.click('[data-motion]');
const motion = await desktop.locator('[data-motion]').innerText();
if (!/Calm/i.test(motion)) throw new Error(`Motion toggle did not calm: ${motion}`);
await desktop.keyboard.press('n');
await shoot(pageSafe(desktop), '04-sheet2');

const phone = await browser.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
phone.on('pageerror', (error) => errors.push(`phone: ${error.message}`));
phone.on('console', (msg) => {
  if (msg.type() === 'error') errors.push(`phone console: ${msg.text()}`);
});
await phone.goto(base, { waitUntil: 'networkidle' });
await phone.click('[data-begin]');
await phone.waitForTimeout(600);
await phone.click('[data-fold="bridge"]');
await phone.waitForTimeout(250);
await shoot(phone, '05-phone');
const folded = await phone.locator('[data-note]').innerText();
if (!/folds/i.test(folded)) throw new Error(`Touch fold did not register: ${folded}`);

function pageSafe(page) {
  return page;
}

if (errors.length) {
  console.error(errors.join('\n'));
  process.exitCode = 1;
} else {
  console.log('browser flow ok');
}
await browser.close();
