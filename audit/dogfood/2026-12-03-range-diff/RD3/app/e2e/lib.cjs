const { chromium } = require('playwright');
const path = require('path');
const SHOTS = path.resolve(__dirname, '../../shots');
const BASE = process.env.BASE || 'http://localhost:5673/';

async function open(opts = {}) {
  const browser = await chromium.launch();
  const context = await browser.newContext({ viewport: opts.viewport || { width: 1500, height: 900 }, deviceScaleFactor: opts.dsf || 1, colorScheme: opts.colorScheme || 'light', ...opts.context });
  await context.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: new URL(BASE).origin });
  const page = await context.newPage();
  const logs = [];
  page.on('console', (m) => logs.push(`[${m.type()}] ${m.text()}`));
  page.on('pageerror', (e) => logs.push(`[pageerror] ${e.message}`));
  await page.goto(BASE + (opts.query || ''), { waitUntil: 'load' });
  await page.waitForSelector('.ssg-root', { timeout: 60000 });
  await page.waitForFunction(() => !!window.__app);
  return { browser, context, page, logs };
}

const shot = (page, name, opts = {}) => page.screenshot({ path: path.join(SHOTS, name + '.png'), ...opts });
const barText = (page) => page.evaluate(() => document.querySelector('.ssg-bar-chip--diff')?.textContent ?? '(no diff chip)');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

module.exports = { open, shot, barText, sleep, SHOTS, BASE };
