const L = require('./lib.cjs');
const url = process.argv[2] ?? 'http://localhost:5663/';
const throttle = Number(process.argv[3] ?? 4);
(async () => {
  const { browser, page, logs } = await L.open(url);
  const cdp = await page.context().newCDPSession(page);
  // 先にメニューを開いて閉じておく(遅延読み込みの影響を除く)
  await L.openMenu(page, '単価'); await page.keyboard.press('Escape');
  await L.openReplace(page, '(株)', '株式会社', '[data-row-key="1"] [data-ssg-col-key="name"]');
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: throttle });
  await page.evaluate(() => { window.__rc3.rowsChangeLog.length = 0; window.__raT0 = performance.now(); });
  await page.locator('.ssg-find-bar button', { hasText: 'すべて置換' }).click();
  await page.locator('[role=columnheader][data-ssg-col-key="price"]').first().hover();
  await page.waitForTimeout(300);
  await L.shot(page, '11-sort-hover');
  await page.locator('[aria-label="単価 の列メニュー"]').click({ timeout: 5000 }).catch((e) => console.log('menu click failed', e.message.split('\n')[0]));
  await page.waitForTimeout(500);
  await L.shot(page, '11-sort-menu');
  const items = await page.evaluate(() => [...document.querySelectorAll('[role=menu] [role^=menuitem]')].map((e) => e.textContent.trim()).join(' | '));
  console.log('menu items:', items, 'msg', await page.locator('.ssg-find-bar-message').textContent());
  await page.getByRole('menuitemradio', { name: '降順で並び替え' }).click({ timeout: 5000 }).catch((e) => console.log('sort click failed', e.message.split('\n')[0]));
  const st = async (label) => console.log(label, JSON.stringify(await page.evaluate(() => { const bar = document.querySelector('.ssg-find-bar'); return { t: Math.round(performance.now() - window.__raT0), msg: bar?.querySelector('.ssg-find-bar-message')?.textContent, count: bar?.querySelector('.ssg-find-bar-count')?.textContent, top: document.querySelector('.ssg-bar--top')?.textContent.slice(0, 60), log: window.__rc3.rowsChangeLog.length }; })));
  for (let i = 0; i < 6; i++) { await page.waitForTimeout(2000); await st('wait'); }
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 });
  await page.waitForTimeout(1000); await st('final');
  const res = await page.evaluate(() => { const rows = window.__rc3.rows(); return { left: rows.filter((r) => r.maker.includes('(株)')).length, ok: rows.filter((r) => r.maker.includes('株式会社')).length, firstIds: rows.slice(0, 3).map((r) => r.id) }; });
  console.log(res);
  await L.shot(page, '11-sort-during');
  console.log(logs.filter((l) => !/vite|DevTools/.test(l)).join('\n'));
  await browser.close();
})();
