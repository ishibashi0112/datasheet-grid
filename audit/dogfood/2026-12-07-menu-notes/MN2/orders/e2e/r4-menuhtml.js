const { chromium } = require('playwright');
const L = require('./lib');
(async () => {
  const b = await chromium.launch();
  const page = await (await b.newContext({ viewport: { width: 800, height: 700 } })).newPage();
  const logs = []; page.on('console', (m) => logs.push(m.type() + ' ' + m.text()));
  await page.goto(L.BASE + '/repro2'); await page.waitForSelector('.ssg-body-cell'); await page.waitForTimeout(300);
  await L.clickCell(page, 'r3', 'memo', { button: 'right' });
  await page.waitForTimeout(300);
  const html = await page.evaluate(() => document.querySelector('[role="menu"]').outerHTML.replace(/style="[^"]*"/g, ''));
  const focus = await page.evaluate(() => document.activeElement.getAttribute('role'));
  await page.keyboard.press('ArrowDown');
  const f2 = await page.evaluate(() => document.activeElement.textContent);
  await page.keyboard.press('Escape');
  await page.waitForTimeout(200);
  await page.keyboard.press('Shift+F2');
  await page.waitForTimeout(300);
  const dialogs = await page.locator('[role="dialog"]').count();
  // Delete / copy keys
  await L.clickCell(page, 'r2', 'memo');
  await page.keyboard.press('Delete');
  await page.waitForTimeout(200);
  const v = await page.evaluate(() => document.querySelector('.ssg-body-row[data-row-key="r2"] [data-ssg-col-key="memo"]').textContent);
  require('fs').writeFileSync(`/tmp/dogfood-mn/MN2/shots/r4-${process.env.LABEL}.html`, html);
  console.log(process.env.LABEL, 'focus after right-click', focus, 'ArrowDown ->', f2, 'Shift+F2 dialogs', dialogs, 'Delete -> r2.memo', JSON.stringify(v), 'html len', html.length, 'logs', JSON.stringify(logs));
  await b.close();
})();
