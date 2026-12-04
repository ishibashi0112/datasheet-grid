const fs = require('fs');
const { open, shot } = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await open(`http://localhost:5675/?presence=off&rows=${process.argv[2] || 'signal'}`);
  await page.click('[data-test=next]'); await page.waitForTimeout(300);
  const a = await page.evaluate(() => { const el = document.querySelector('.ssg-body-cell[id$=active-cell]'); return { key: el.closest('[data-row-key]').getAttribute('data-row-key'), col: el.getAttribute('data-ssg-col-key') }; });
  const cell = page.locator(`.ssg-body-row[data-row-key="${a.key}"] [data-ssg-col-key="${a.col}"]`);
  const bb = await cell.boundingBox();
  await page.mouse.click(bb.x + 20, bb.y + 10, { button: 'right' });
  await page.waitForTimeout(400);
  const menu = await page.evaluate(() => [...document.querySelectorAll('[role=menu], [role=menuitem], .ssg-context-menu, [class*=context]')].map((e) => e.className + ' | ' + e.getAttribute('role') + ' | ' + e.textContent.slice(0, 100)));
  console.log(a, menu);
  await shot(page, 'ctxmenu');
  console.log(logs.filter((l) => !l.includes('[vite]')).join('\n').slice(0, 2000));
  await browser.close();
})();
