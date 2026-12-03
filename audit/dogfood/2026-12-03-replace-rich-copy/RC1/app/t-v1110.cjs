// 1.11.0 と候補の比較: 検索バーが今の当たりを隠すか / 1 セルのコピー / 検索バーのボタンの Esc
const h = require('./h.cjs');
(async () => {
  const tag = process.env.TAG || 'v1110';
  const { browser, page, logs } = await h.open();
  const log = (...a) => console.log(tag, a.map(x => typeof x === 'string' ? x : JSON.stringify(x)).join(' '));
  await h.clickCell(page, 'SO-26-00001', 'customer');
  await page.keyboard.press('Control+f');
  await page.keyboard.type('(株)');
  await page.waitForTimeout(400);
  await page.keyboard.press('Enter'); await page.keyboard.press('Enter');
  await page.waitForTimeout(400);
  const rects = await page.evaluate(() => { const a = document.querySelector('.ssg-body-cell[aria-selected="true"]'); const c = a.getBoundingClientRect(); const b = document.querySelector('.ssg-find-bar').getBoundingClientRect(); const ox = Math.max(0, Math.min(c.right, b.right) - Math.max(c.left, b.left)); const oy = Math.max(0, Math.min(c.bottom, b.bottom) - Math.max(c.top, b.top)); return { act: a.closest('[data-row-key]').dataset.rowKey + ':' + a.dataset.ssgColKey, cell: [c.left, c.top, c.right, c.bottom].map(Math.round), bar: [b.left, b.top, b.right, b.bottom].map(Math.round), overlap: Math.round(ox * oy / ((c.right - c.left) * (c.bottom - c.top)) * 100) + '%' }; });
  log('Ctrl+F の 3 番目の当たり:', rects);
  await page.screenshot({ path: h.SHOTS + `cmp-${tag}-findbar.png`, clip: { x: 700, y: 100, width: 800, height: 260 } });
  // ボタンにフォーカスして Esc
  await page.locator('.ssg-find-bar-btn[aria-label="次のヒットへ"]').focus();
  await page.keyboard.press('Escape'); await page.waitForTimeout(300);
  log('↓ ボタンで Esc → 検索バー:', await page.locator('.ssg-find-bar').count());
  log('logs', logs);
  await browser.close();
})();
