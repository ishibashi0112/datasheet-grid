const { chromium } = require('playwright');
const zlib = require('zlib');
const BASE = 'http://localhost:3662';
(async () => {
  const browser = await chromium.launch();
  const res = {};
  for (const block of [false, true]) for (const name of ['empty', 'none', 'standard', 'find', 'replace', 'rich', 'both']) {
    const ctx = await browser.newContext();
    if (block) await ctx.addInitScript(() => { window.requestIdleCallback = () => 0; });
    const page = await ctx.newPage();
    const js = new Map();
    page.on('response', async (r) => { const url = r.url(); if (/\.js(\?|$)/.test(url)) { try { js.set(url, await r.body()); } catch {} } });
    await page.goto(`${BASE}/size/${name}`, { waitUntil: 'networkidle' });
    await page.waitForTimeout(1500);
    let gz = 0; for (const [, b] of js) gz += zlib.gzipSync(b, { level: 9 }).length;
    res[`${block ? 'noidle' : 'idle'}:${name}`] = gz;
    await ctx.close();
  }
  for (const mode of ['idle', 'noidle']) {
    const e = res[`${mode}:empty`];
    console.log(mode, ['none', 'standard', 'find', 'replace', 'rich', 'both'].map((n) => `${n}=${((res[`${mode}:${n}`] - e) / 1024).toFixed(2)}`).join(' '));
  }
  await browser.close();
})();
