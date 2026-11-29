// 最小再現 3 を叩く: 左のペインの G の掴み手を、W と V の間(中央の右の方)へ
const { chromium } = require('playwright');
(async () => {
  const url = (process.env.BASE || 'http://127.0.0.1:5603') + '/repro3.html';
  const browser = await chromium.launch();
  const page = await (await browser.newContext({ viewport: { width: 900, height: 400 }, deviceScaleFactor: 1 })).newPage();
  const logs = [];
  page.on('console', (m) => logs.push(`[${m.type()}] ${m.text()}`));
  page.on('pageerror', (e) => logs.push(`[pageerror] ${e.message}`));
  await page.goto(url);
  await page.waitForSelector('[role="gridcell"]');
  const info = () => page.evaluate(() => ({
    groups: [...document.querySelectorAll('.ssg-col-group-cell')].map((e) => { const b = e.getBoundingClientRect(); return `${e.getAttribute('data-ssg-col-group')}[${e.closest('[data-pane]').getAttribute('data-pane')}]:${Math.round(b.x)}-${Math.round(b.x + b.width)}`; }).join(' '),
    cols: window.__cols.map((c) => c.key + (c.pinned ? '@' + c.pinned : '')).join(' '),
  }));
  console.log('最初', JSON.stringify(await info()));
  const g = await page.evaluate(() => { const b = document.querySelector('.ssg-col-group-cell[data-ssg-col-group="g"]').getBoundingClientRect(); return { x: b.x, y: b.y, w: b.width, h: b.height }; });
  await page.mouse.move(g.x + 15, g.y + g.h / 2);
  await page.waitForTimeout(200);
  const grip = await page.evaluate(() => { const b = document.querySelector('.ssg-col-group-cell[data-ssg-col-group="g"] .ssg-col-group-grip').getBoundingClientRect(); return { x: b.x + b.width / 2, y: b.y + b.height / 2 }; });
  const v = await page.evaluate(() => { const b = document.querySelector('[role="columnheader"][data-ssg-col-key="x"]').getBoundingClientRect(); return { x: b.x + 6, y: b.y + b.height / 2 }; });
  await page.mouse.move(grip.x, grip.y);
  await page.mouse.down();
  for (let i = 1; i <= 15; i++) { await page.mouse.move(grip.x + (v.x + 4 - grip.x) * i / 15, grip.y + (v.y - grip.y) * i / 15); await page.waitForTimeout(30); }
  await page.waitForTimeout(300);
  const ind = await page.evaluate(() => [...document.querySelectorAll('.ssg-col-drop-indicator')].filter((e) => getComputedStyle(e).display !== 'none' && e.getBoundingClientRect().height > 0).map((e) => Math.round(e.getBoundingClientRect().x)));
  console.log('ポインタ x=', Math.round(v.x + 4), '(X の左端の近く)縦線 x=', ind);
  await page.screenshot({ path: __dirname + '/shots/r3b-dragging.png' });
  await page.mouse.up();
  await page.waitForTimeout(600);
  console.log('離した後', JSON.stringify(await info()));
  await page.screenshot({ path: __dirname + '/shots/r3b-after.png' });
  console.log(logs.filter((l) => !l.includes('[vite]') && !l.includes('DevTools')).join('\n'));
  await browser.close();
})();
