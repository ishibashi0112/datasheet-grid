const h = require('./h.cjs');
(async () => {
  const tag = process.env.TAG || 'v1110';
  const { browser, page } = await h.open();
  await h.clickCell(page, 'SO-26-00002', 'customer');
  await page.keyboard.press(process.env.KEY || 'Control+f');
  await page.keyboard.type('午前中着');
  await page.waitForTimeout(500);
  const r = await page.evaluate(() => { const a = document.querySelector('.ssg-body-cell[aria-selected="true"]'); const c = a.getBoundingClientRect(); const b = document.querySelector('.ssg-find-bar').getBoundingClientRect(); const ox = Math.max(0, Math.min(c.right, b.right) - Math.max(c.left, b.left)); const oy = Math.max(0, Math.min(c.bottom, b.bottom) - Math.max(c.top, b.top)); return { act: a.closest('[data-row-key]').dataset.rowKey + ':' + a.dataset.ssgColKey, overlap: Math.round(ox * oy / ((c.right - c.left) * (c.bottom - c.top)) * 100) + '%', barH: Math.round(b.height) }; });
  console.log(tag, process.env.KEY || 'Control+f', '1 行目の備考の当たり:', r);
  await browser.close();
})();
