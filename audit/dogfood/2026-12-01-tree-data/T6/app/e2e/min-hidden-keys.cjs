// 最小再現: applyState の closedTreeRows に書いた「無いキー」「子の無い行」は getState に出ないが、後でその行が親になると閉じて始まる
const { chromium } = require('playwright');
(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage();
  await page.goto('http://127.0.0.1:5636/min.html?mode=depth');
  await page.waitForSelector('.ssg-tree-cell');
  const view = () => page.evaluate(() => [...document.querySelectorAll('.ssg-body-row[data-pane="center"]')].sort((a, b) => a.dataset.rowIndex - b.dataset.rowIndex).map((e) => `${e.dataset.rowKey}${e.getAttribute('aria-expanded') === 'true' ? '▾' : e.getAttribute('aria-expanded') === 'false' ? '▸' : ''}`).join(' '));
  await page.evaluate(() => window.__grid.applyState({ closedTreeRows: ['Z', 'D'] }));
  await page.waitForTimeout(300);
  console.log('applyState([Z, D]) 後:', await view(), 'getState:', JSON.stringify(await page.evaluate(() => window.__grid.getState().closedTreeRows)));
  await page.evaluate(() => window.__grid.applyRows([...window.__rows, { id: 'D1', parentId: 'D', name: '新人', score: 0 }, { id: 'Z', parentId: null, name: '新部署', score: 0 }, { id: 'Z1', parentId: 'Z', name: '新部署の人', score: 0 }]));
  await page.waitForTimeout(300);
  console.log('D の下と Z を足した後:', await view(), 'getState:', JSON.stringify(await page.evaluate(() => window.__grid.getState().closedTreeRows)));
  await browser.close();
})();
