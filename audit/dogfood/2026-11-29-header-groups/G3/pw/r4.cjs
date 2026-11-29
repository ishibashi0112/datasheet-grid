const { chromium } = require('playwright');
(async () => {
  const url = (process.env.BASE || 'http://127.0.0.1:5603') + '/repro4.html';
  const browser = await chromium.launch();
  const page = await (await browser.newContext({ viewport: { width: 800, height: 400 }, deviceScaleFactor: 1 })).newPage();
  const logs = [];
  page.on('console', (m) => logs.push(`[${m.type()}] ${m.text()}`));
  page.on('pageerror', (e) => logs.push(`[pageerror] ${e.message}`));
  await page.goto(url);
  await page.waitForSelector('[role="gridcell"]');
  await page.waitForTimeout(500);
  // G1 を閉じる
  await page.hover('.ssg-col-group-cell[data-ssg-col-group="g1"]');
  await page.click('.ssg-col-group-cell[data-ssg-col-group="g1"] .ssg-col-group-toggle');
  await page.waitForTimeout(2000);
  const info = await page.evaluate(() => ({
    groups: [...document.querySelectorAll('.ssg-col-group-cell')].map((e) => `${e.getAttribute('data-ssg-col-group')}"${e.textContent.trim()}"${e.classList.contains('ssg-col-group-cell--closed') ? '(closed)' : ''}`).join(' '),
    cols: [...document.querySelectorAll('[role="columnheader"][data-ssg-col-key]')].map((e) => e.textContent.trim()).join(','),
  }));
  console.log('2 秒後(10 回ほど描き直し):', JSON.stringify(info));
  await page.screenshot({ path: __dirname + '/shots/r4.png' });
  const warn = logs.filter((l) => l.startsWith('[warning]') || l.startsWith('[error]'));
  console.log('警告の数:', warn.length);
  console.log(warn.join('\n---\n'));
  await browser.close();
})();
