const { chromium } = require('playwright');
(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  await page.goto('http://localhost:5684/');
  await page.waitForFunction(() => window.__pg4?.main.current && !document.querySelector('[role="grid"][aria-busy="true"]'), null, { timeout: 10000 });
  await page.waitForTimeout(500);
  const h = (fn) => page.evaluate(fn);
  const st = () => h(() => { const g = window.__pg4.main.current; const a = g.getActiveCell(); return { page: g.getPageInfo().page, active: a, key: a && g.getRowKey(a.row), sel: g.getSelection() }; });
  // 1) 5 ページ目の 6 行目(row 85)→ ‹ ボタン
  await h(() => { const g = window.__pg4.main.current; g.setPage(4); g.selectCell(85, 2); });
  await page.waitForTimeout(200);
  await page.locator('.app > .grid-wrap .ssg-pager-button--prev').click();
  await page.waitForTimeout(300);
  console.log('1) page 5 row 85 -> ‹ :', JSON.stringify(await st()));
  // 2) 絞り込み(列フィルター相当: applyState)
  await h(() => { const g = window.__pg4.main.current; g.setPage(4); g.selectCell(85, 2); });
  await page.waitForTimeout(200);
  await page.locator('.app > .grid-wrap .ssg-bar-input').fill('部');
  await page.waitForTimeout(800);
  console.log('2) page 5 row 85 -> global filter :', JSON.stringify(await st()));
  await page.locator('.app > .grid-wrap .ssg-bar-input').fill('');
  await page.waitForTimeout(800);
  // 3) 並べ替え(applyState)
  await h(() => { const g = window.__pg4.main.current; g.setPage(4); g.selectCell(85, 2); g.applyState({ sort: [{ key: 'name', direction: 'asc' }] }); });
  await page.waitForTimeout(400);
  console.log('3) page 5 row 85 -> sort :', JSON.stringify(await st()));
  // 4) 範囲を選んでから ページを替える
  await h(() => { const g = window.__pg4.main.current; g.applyState({ sort: [] }); g.setPage(4); g.selectRange({ start: { row: 82, col: 1 }, end: { row: 86, col: 3 } }); });
  await page.waitForTimeout(300);
  await page.locator('.app > .grid-wrap .ssg-pager-button--next').click();
  await page.waitForTimeout(300);
  console.log('4) range then › :', JSON.stringify(await st()));
  await browser.close();
})();
