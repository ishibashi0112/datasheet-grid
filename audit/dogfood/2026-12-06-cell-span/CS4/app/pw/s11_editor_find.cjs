const L = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await L.open();
  // 上が切れた結合で F2
  await page.evaluate(() => window.__app.grid().setScrollPosition({ top: 36 * 5 + 10 }));
  await page.waitForTimeout(300);
  let c = await L.cellBox(page, 'INV-2026-0002-1', 'customer');
  const headerBottom = await page.evaluate(() => document.querySelector('.invoice-grid [role="columnheader"]').getBoundingClientRect().bottom);
  console.log('merge box', c, 'header bottom', headerBottom);
  await page.mouse.click(c.x + 40, headerBottom + 100);
  await page.keyboard.press('F2');
  await page.waitForTimeout(400);
  let ed = await page.evaluate(() => { const el = document.activeElement; const r = el.getBoundingClientRect(); return { tag: el.tagName, value: el.value, top: r.top, h: r.height }; });
  console.log('F2 editor', ed, 'scroll', await page.evaluate(() => window.__app.grid().getScrollPosition()));
  await page.screenshot({ path: __dirname + '/shots/11_editor_cut.png', clip: { x: 0, y: 140, width: 1100, height: 420 } });
  await page.keyboard.press('Escape');
  // ダブルクリック(下の端)
  c = await L.cellBox(page, 'INV-2026-0002-1', 'customer');
  await page.mouse.dblclick(c.x + 40, c.y + c.h - 6);
  await page.waitForTimeout(400);
  ed = await page.evaluate(() => { const el = document.activeElement; const r = el.getBoundingClientRect(); return { tag: el.tagName, value: el.value, top: r.top, h: r.height }; });
  console.log('dblclick editor', ed, 'scroll', await page.evaluate(() => window.__app.grid().getScrollPosition()));
  await page.keyboard.press('Escape');
  // 検索: 「青葉」
  await page.evaluate(() => window.__app.grid().setScrollPosition({ top: 0 }));
  c = await L.cellBox(page, 'INV-2026-0001-1', 'qty');
  await page.mouse.click(c.x + 10, c.y + 10);
  await page.keyboard.press('Control+f');
  await page.waitForTimeout(300);
  await page.keyboard.type('青葉');
  await page.waitForTimeout(800);
  const findInfo = await page.evaluate(() => ({ bar: document.querySelector('.invoice-grid .ssg-find-bar')?.textContent, marks: document.querySelectorAll('.invoice-grid mark.ssg-find-mark').length }));
  const expected = await page.evaluate(() => { const rows = window.__app.rows(); const invs = new Set(rows.filter((r) => r.customer === 'C-01').map((r) => r.invoiceNo)); return invs.size; });
  console.log('find 青葉', findInfo, 'expected merged cells (invoices of C-01)', expected);
  await page.screenshot({ path: __dirname + '/shots/11_find.png', clip: { x: 0, y: 100, width: 1400, height: 460 } });
  // 置換(取引先の名前を丸ごと)
  await page.keyboard.press('Escape');
  await page.keyboard.press('Control+h');
  await page.waitForTimeout(300);
  const inputs = await page.evaluate(() => [...document.querySelectorAll('.invoice-grid .ssg-find-bar input')].map((i) => i.getAttribute('aria-label') || i.placeholder));
  console.log('find inputs', inputs);
  await L.clearLog(page);
  const res = await page.evaluate(async () => {
    const g = window.__app.grid();
    g.openFind({ query: '株式会社 青葉商事', replace: true });
    await new Promise((r) => setTimeout(r, 800));
    const out = await g.replaceAll('株式会社 さくら物産');
    return out;
  });
  await page.waitForTimeout(400);
  console.log('replaceAll result', res, JSON.stringify((await L.lastLog(page)).calls.map((c) => c.length)), 'C-01 rows left', await page.evaluate(() => window.__app.rows().filter((r) => r.customer === 'C-01').length));
  // 元に戻す 1 回
  c = await L.cellBox(page, 'INV-2026-0001-1', 'qty');
  await page.keyboard.press('Escape');
  await page.mouse.click(c.x + 10, c.y + 10);
  await page.keyboard.press('Control+z');
  await page.waitForTimeout(300);
  console.log('after undo C-01 rows', await page.evaluate(() => window.__app.rows().filter((r) => r.customer === 'C-01').length));
  console.log(logs.filter((l) => !l.includes('vite') && !l.includes('DevTools')).join('\n'));
  await browser.close();
})();
