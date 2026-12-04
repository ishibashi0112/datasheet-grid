// 全体フィルター「ベトナム」中にすべて置換 → 置換中にフィルターを消す
const L = require('./lib.cjs');
const throttle = Number(process.argv[2] ?? 4);
const action = process.argv[3] ?? 'clear';
(async () => {
  const { browser, page, logs } = await L.open('http://localhost:5663/');
  const cdp = await page.context().newCDPSession(page);
  await page.locator('.ssg-bar--top input').click(); await page.keyboard.type('ベトナム'); await page.waitForTimeout(2500);
  console.log('view', await page.evaluate(() => document.querySelector('.ssg-bar--top')?.textContent.match(/行 \d+ \/ \d+/)?.[0]));
  await L.openReplace(page, '(株)', '株式会社', '[role=row] [data-ssg-col-key="name"]');
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: throttle });
  await page.evaluate(() => { window.__t0 = performance.now(); });
  await page.locator('.ssg-find-bar button', { hasText: 'すべて置換' }).click();
  if (action === 'clear') { await page.locator('.ssg-bar--top input').click(); await page.keyboard.press('Control+a'); await page.keyboard.press('Delete'); }
  if (action === 'other') { await page.locator('.ssg-bar--top input').click(); await page.keyboard.press('Control+a'); await page.keyboard.type('タイ'); }
  console.log('action done at', await page.evaluate(() => Math.round(performance.now() - window.__t0)), await page.locator('.ssg-find-bar-message').textContent());
  await page.waitForFunction(() => /件を置換/.test(document.querySelector('.ssg-find-bar-message')?.textContent ?? ''), null, { timeout: 90000 });
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 });
  await page.waitForTimeout(1000);
  const res = await page.evaluate(() => {
    const init = window.__rc3.initial; const rows = window.__rc3.rows(); const by = {};
    for (let i = 0; i < rows.length; i++) { if (init[i].maker !== rows[i].maker) { const o = rows[i].origin; by[o] = (by[o] ?? 0) + 1; } }
    const expViet = init.filter((r) => r.maker.includes('(株)') && Object.values(r).some((v) => String(v).includes('ベトナム'))).length;
    return { by, expViet, total: Object.values(by).reduce((a, b) => a + b, 0) };
  });
  console.log('msg', await page.locator('.ssg-find-bar-message').textContent(), JSON.stringify(res), 'view', await page.evaluate(() => document.querySelector('.ssg-bar--top')?.textContent.match(/行 \d+ \/ \d+/)?.[0]));
  await browser.close();
})();
