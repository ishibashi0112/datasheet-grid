// 最小再現 1 を叩く: C を選ぶ → グループを閉じる → 「x」+ Enter
const { chromium } = require('playwright');
(async () => {
  const url = process.env.URL || 'http://127.0.0.1:5603/repro1.html';
  const browser = await chromium.launch();
  const page = await (await browser.newContext({ viewport: { width: 900, height: 500 }, deviceScaleFactor: 1 })).newPage();
  const logs = [];
  page.on('console', (m) => logs.push(`[${m.type()}] ${m.text()}`));
  page.on('pageerror', (e) => logs.push(`[pageerror] ${e.message}`));
  await page.goto(url);
  await page.waitForSelector('[role="gridcell"]');
  const cellAt = (r, k) => page.evaluate(([r, k]) => { const el = document.querySelector(`[role="row"][data-row-key="${r}"] [role="gridcell"][data-ssg-col-key="${k}"]`); const b = el.getBoundingClientRect(); return { x: b.x + b.width / 2, y: b.y + b.height / 2 }; }, [r, k]);
  const active = () => page.evaluate(() => JSON.stringify(window.__grid.current.getActiveCell()));
  const c = await cellAt(2, 'c');
  await page.mouse.click(c.x, c.y);
  console.log('C2 を選ぶ', await active());
  const g = await page.$('.ssg-col-group-cell[data-ssg-col-group="g"]');
  await g.hover();
  await page.click('.ssg-col-group-cell[data-ssg-col-group="g"] .ssg-col-group-toggle');
  await page.waitForTimeout(300);
  console.log('グループを閉じた後', await active(), await page.evaluate(() => [...document.querySelectorAll('[role="columnheader"][data-ssg-col-key]')].map((e) => e.getAttribute('data-ssg-col-key')).join(',')));
  await page.keyboard.type('x');
  await page.keyboard.press('Enter');
  await page.waitForTimeout(300);
  console.log('「x」+ Enter の後の行 2:', await page.evaluate(() => [...document.querySelectorAll('[role="row"][data-row-key="2"] [role="gridcell"]')].map((e) => `${e.getAttribute('data-ssg-col-key')}=${e.textContent}`).join(' ')));
  // 開く方向
  const c2 = await cellAt(4, 'd');
  await page.mouse.click(c2.x, c2.y);
  console.log('D4 を選ぶ(閉じた状態)', await active());
  await page.click('.ssg-col-group-cell[data-ssg-col-group="g"] .ssg-col-group-toggle');
  await page.waitForTimeout(300);
  console.log('開いた後', await active(), 'アクティブの列キー:', await page.evaluate(() => { const a = window.__grid.current.getActiveCell(); return [...document.querySelectorAll('[role="columnheader"][data-ssg-col-key]')][a.col]?.getAttribute('data-ssg-col-key'); }));
  console.log(logs.filter((l) => !l.includes('[vite]') && !l.includes('DevTools')).join('\n'));
  await browser.close();
})();
