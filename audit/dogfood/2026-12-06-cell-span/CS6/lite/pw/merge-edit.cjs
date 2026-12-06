const { chromium } = require('playwright');
(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1100, height: 760 }, deviceScaleFactor: 2 });
  await page.goto(`http://127.0.0.1:${process.argv[2] || 5766}/`);
  await page.waitForTimeout(800);
  const st = () => page.evaluate(() => ({ active: window.__grid.getActiveCell(), sel: JSON.stringify(window.__grid.getSelection()?.range), canUndo: window.__grid.canUndo() }));
  const log = () => page.evaluate(() => window.__log.splice(0).filter((l) => l.name === 'onRowsChange').map((l) => l.data.changed.map((c) => `${c.id}:${c.date}`).join(',')));
  const cell = (r, c) => page.locator(`.ssg-body-row[data-row-key="${r}"] [data-ssg-col-key="${c}"]`).first();
  const b = await cell('s1', 'date').boundingBox();
  await page.mouse.click(b.x + 30, b.y + 15);
  await page.keyboard.press('F2');
  await page.keyboard.press('Control+a');
  await page.keyboard.type('2026-12-02');
  // date の入力欄は native → 値を入れる
  await page.evaluate(() => { const i = document.querySelector('.ssg-root input'); if (i && i.type === 'date') { const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set; set.call(i, '2026-12-02'); i.dispatchEvent(new Event('input', { bubbles: true })); i.dispatchEvent(new Event('change', { bubbles: true })); } });
  await page.keyboard.press('Enter');
  await page.waitForTimeout(300);
  const r = { afterEnter: { log: await log(), ...(await st()), span: await cell('s1', 'date').getAttribute('aria-rowspan') } };
  await page.locator('.ssg-root').first().screenshot({ path: 'shots-in/merge-edit.png' });
  await page.keyboard.press('Delete');
  await page.waitForTimeout(200);
  r.afterDelete = { log: await log(), ...(await st()) };
  console.log(JSON.stringify(r, null, 1));
  await browser.close();
})();
