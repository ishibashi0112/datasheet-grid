const { open, shot, box } = require('./lib.cjs');
(async () => {
  const { browser, page } = await open({ init: () => { if (!sessionStorage.getItem('x')) { localStorage.removeItem('g5-schedule-state'); sessionStorage.setItem('x', '1'); } } });
  await page.evaluate(() => window.g5grid.current.setColumnGroupOpen('jan', false));
  await page.waitForTimeout(300);
  await page.evaluate(() => window.g5grid.current.openToolPanel?.('columns'));
  await page.waitForTimeout(300);
  let opened = await page.$('[role=dialog]');
  if (!opened) {
    const hb = await box(page, '.ssg-header-row [data-ssg-col-key="status"]');
    await page.mouse.click(hb.x + hb.width / 2, hb.y + hb.height - 8, { button: 'right' });
    await page.waitForTimeout(300);
    await page.click('[role=menu] >> text=列の表示');
    await page.waitForTimeout(500);
  }
  // 検索で「1月」
  await page.fill('[role=dialog] input', '1/');
  await page.waitForTimeout(400);
  await shot(page, 'dbg7-toolpanel-jan-closed', { x: 980, y: 90, width: 420, height: 450 });
  const items = await page.evaluate(() => [...document.querySelectorAll('[role=dialog] [aria-pressed]')].map((b) => `${b.textContent.trim()}=${b.getAttribute('aria-pressed')}`).join(' '));
  console.log(items);
  await browser.close();
})();
