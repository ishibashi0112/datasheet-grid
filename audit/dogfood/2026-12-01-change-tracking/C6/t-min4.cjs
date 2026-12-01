// 最小再現: 貼り付け(5,000 行 × 20 列)の後の getChanges / revertChanges
const { chromium } = require('playwright');
const qs = process.argv[2] || 'rows=5000&cols=200';
(async () => {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 1400, height: 800 } });
  await ctx.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: 'http://localhost:5626' });
  const page = await ctx.newPage();
  await page.goto('http://localhost:5626/min.html?' + qs);
  await page.waitForSelector('.ssg-body-cell');
  await page.evaluate(() => navigator.clipboard.writeText(Array.from({ length: 5000 }, (_, r) => Array.from({ length: 20 }, (_, i) => 500 + i + r).join('\t')).join('\n')));
  await page.locator('.ssg-body-row[data-row-key="R0"] [data-ssg-col-key="c0"]').first().click();
  const t0 = Date.now();
  await page.keyboard.press('Control+v');
  await page.waitForFunction(() => /5000 行/.test(document.querySelector('.ssg-bar-chip--unsaved')?.textContent ?? ''), null, { timeout: 60000 });
  console.log('paste wall ms', Date.now() - t0, await page.textContent('.ssg-bar-chip--unsaved'));
  await page.waitForTimeout(800);
  const r = [];
  for (let i = 0; i < 3; i++) { await page.click('#gc'); await page.waitForTimeout(300); r.push(await page.textContent('#log')); }
  await page.click('#rv'); await page.waitForTimeout(500); r.push(await page.textContent('#log'));
  console.log(qs, r.join(' / '));
  await browser.close();
})();
