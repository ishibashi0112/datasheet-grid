// 入力行にアクティブセルがあるときの onActiveCellChange / getSelection / getSelectedRows / getActiveCell
const { open } = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await open('?rows=30');
  await page.click('.ssg-body-row[data-pane=center][data-row-key="L-000002"] [data-ssg-col-key=name]'); await page.waitForTimeout(100);
  await page.click('#btn-add'); await page.waitForTimeout(200);
  const info = () => page.evaluate(() => { const g = window.__e5.grid(); return { active: g.getActiveCell(), sel: g.getSelection(), selRows: g.getSelectedRows().map((r) => r && r.code), activeLog: window.__e5.activeLog.slice(-2) }; });
  console.log('empty input row', JSON.stringify(await info()));
  await page.keyboard.type('x-1'); await page.keyboard.press('Tab'); await page.waitForTimeout(150);
  console.log('draft', JSON.stringify(await info()));
  console.log('bar', await page.evaluate(() => document.querySelector('.ssg-root')?.innerText.split('\n').slice(-4).join(' | ')));
  if (logs.length) console.log(logs.map((l) => l.split('\n')[0].slice(0, 200)).join('\n'));
  await browser.close();
})();
