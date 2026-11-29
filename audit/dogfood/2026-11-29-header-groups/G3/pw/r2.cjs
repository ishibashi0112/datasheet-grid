// 最小再現 2 を叩く: X の掴み手を B と C の間へ(離さずに撮る)
const { chromium } = require('playwright');
(async () => {
  const motion = process.argv[2] || 'live';
  const url = (process.env.BASE || 'http://127.0.0.1:5603') + '/repro2.html?motion=' + motion;
  const browser = await chromium.launch();
  const page = await (await browser.newContext({ viewport: { width: 800, height: 400 }, deviceScaleFactor: 1 })).newPage();
  const logs = [];
  page.on('console', (m) => logs.push(`[${m.type()}] ${m.text()}`));
  page.on('pageerror', (e) => logs.push(`[pageerror] ${e.message}`));
  await page.goto(url);
  await page.waitForSelector('[role="gridcell"]');
  const box = (sel) => page.evaluate((sel) => { const b = document.querySelector(sel).getBoundingClientRect(); return { x: b.x, y: b.y, w: b.width, h: b.height }; }, sel);
  const x = await box('[role="columnheader"][data-ssg-col-key="x"]');
  await page.mouse.move(x.x + x.w / 2, x.y + x.h - 10);
  await page.waitForTimeout(200);
  const grip = await box('[role="columnheader"][data-ssg-col-key="x"] .ssg-header-grip');
  const c = await box('[role="columnheader"][data-ssg-col-key="c"]');
  const from = { x: grip.x + grip.w / 2, y: grip.y + grip.h / 2 };
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  for (let i = 1; i <= 15; i++) { await page.mouse.move(from.x + (c.x + 8 - from.x) * i / 15, from.y); await page.waitForTimeout(30); }
  await page.waitForTimeout(500);
  const info = await page.evaluate(() => ({
    groups: [...document.querySelectorAll('.ssg-col-group-cell')].map((e) => { const b = e.getBoundingClientRect(); return `${e.getAttribute('data-ssg-col-group')}:${Math.round(b.x)}-${Math.round(b.x + b.width)}`; }).join(' '),
    cols: [...document.querySelectorAll('[role="columnheader"][data-ssg-col-key]')].map((e) => { const b = e.getBoundingClientRect(); return `${e.getAttribute('data-ssg-col-key')}:${Math.round(b.x)}-${Math.round(b.x + b.width)}`; }).join(' '),
  }));
  console.log(motion, 'ドラッグ中', JSON.stringify(info));
  await page.screenshot({ path: __dirname + `/shots/r2-${motion}-dragging.png` });
  await page.mouse.up();
  await page.waitForTimeout(600);
  console.log(motion, '離した後', await page.evaluate(() => [...document.querySelectorAll('.ssg-col-group-cell')].map((e) => { const b = e.getBoundingClientRect(); return `${e.getAttribute('data-ssg-col-group')}:${Math.round(b.x)}-${Math.round(b.x + b.width)}`; }).join(' ')));
  console.log(logs.filter((l) => !l.includes('[vite]') && !l.includes('DevTools')).join('\n'));
  await browser.close();
})();
