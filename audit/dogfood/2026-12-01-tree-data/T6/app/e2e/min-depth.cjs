// 最小再現: defaultOpenDepth: 1 の表で、手で開閉していない行を別の深さへ移すと開閉が変わる
const { chromium } = require('playwright');
(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage();
  await page.goto('http://127.0.0.1:5636/min.html?mode=depth');
  await page.waitForSelector('.ssg-tree-cell');
  await page.waitForTimeout(300);
  const view = () => page.evaluate(() => [...document.querySelectorAll('.ssg-body-row[data-pane="center"]')].sort((a, b) => a.dataset.rowIndex - b.dataset.rowIndex).map((e) => `${e.dataset.rowKey}${e.getAttribute('aria-expanded') === 'true' ? '▾' : e.getAttribute('aria-expanded') === 'false' ? '▸' : ''}`).join(' '));
  console.log('最初            :', await view(), JSON.stringify(await page.evaluate(() => window.__grid.getState().closedTreeRows)));
  // B(部長・閉じている)の親を空に → 一番上へ
  await page.evaluate(() => window.__grid.applyRows(window.__rows.map((r) => (r.id === 'B' ? { ...r, parentId: null } : r))));
  await page.waitForTimeout(300);
  console.log('B を一番上へ    :', await view(), JSON.stringify(await page.evaluate(() => window.__grid.getState().closedTreeRows)));
  // E(顧問・開いている)を D の下へ
  await page.evaluate(() => window.__grid.applyRows(window.__rows.map((r) => (r.id === 'E' ? { ...r, parentId: 'A' } : r))));
  await page.waitForTimeout(300);
  console.log('E を社長の下へ  :', await view(), JSON.stringify(await page.evaluate(() => window.__grid.getState().closedTreeRows)));
  await browser.close();
})();
