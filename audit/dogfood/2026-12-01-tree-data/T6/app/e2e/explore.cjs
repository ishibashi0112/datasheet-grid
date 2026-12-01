// 最初の DOM の形を見る
const { chromium } = require('playwright');
const SHOTS = __dirname + '/../../shots';
(async () => {
  const browser = await chromium.launch();
  const context = await browser.newContext({ viewport: { width: 1500, height: 900 }, deviceScaleFactor: 1 });
  const page = await context.newPage();
  const logs = [];
  page.on('console', (m) => logs.push(`[${m.type()}] ${m.text()}`));
  page.on('pageerror', (e) => logs.push(`[pageerror] ${e.message}`));
  await page.goto('http://127.0.0.1:5636/?initial=off');
  await page.waitForSelector('.ssg-body-row');
  await page.waitForTimeout(800);
  await page.screenshot({ path: SHOTS + '/01-initial.png' });
  const info = await page.evaluate(() => {
    const treegrid = document.querySelector('[role="treegrid"]');
    const rows = [...document.querySelectorAll('.ssg-body-row')].slice(0, 6).map((r) => ({
      cls: r.className,
      attrs: [...r.attributes].map((a) => `${a.name}=${a.value}`).join(' '),
      pane: r.closest('[data-pane]')?.getAttribute('data-pane'),
      cell: r.querySelector('.ssg-tree-cell')?.outerHTML.slice(0, 600),
    }));
    return { treegridTag: treegrid?.outerHTML.slice(0, 300), count: document.querySelectorAll('.ssg-body-row').length, rows };
  });
  console.log(JSON.stringify(info, null, 2));
  console.log(logs.join('\n'));
  await browser.close();
})();