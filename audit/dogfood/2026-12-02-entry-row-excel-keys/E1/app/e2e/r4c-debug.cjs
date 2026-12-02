const { openMin, activeMin } = require('./min-lib.cjs');
const path = require('path');
(async () => {
  const { browser, page } = await openMin('n=10&delay=2500&apply=none');
  const p = (...a) => console.log(...a);
  await page.evaluate(() => window.__min.grid().focusNewRow()); await page.waitForTimeout(200);
  await page.keyboard.type('NEW-B'); await page.keyboard.press('Enter'); await page.waitForTimeout(200);
  await page.evaluate(() => window.__min.grid().applyRows((prev) => prev.filter((r) => r.id !== 'r6')));
  await page.waitForTimeout(300);
  const info = await page.evaluate(() => [...document.querySelectorAll('.ssg-body-row')].map((r) => r.getAttribute('data-row-key') + '@' + r.getAttribute('data-pane') + ':' + Math.round(r.getBoundingClientRect().top) + ' tf=' + r.style.transform));
  p(info.join('\n'));
  const b = await page.locator('.ssg-body-row[data-row-key="r1"] [data-ssg-col-key="name"]').first().boundingBox();
  p('r1 name box', JSON.stringify(b));
  p('elementFromPoint', await page.evaluate(([x, y]) => { const e = document.elementFromPoint(x, y); const r = e.closest('.ssg-body-row'); return e.className + ' row=' + (r && r.getAttribute('data-row-key')); }, [b.x + 20, b.y + 10]));
  await page.screenshot({ path: path.resolve(__dirname, '../../shots/r4c.png') });
  await browser.close();
})();
