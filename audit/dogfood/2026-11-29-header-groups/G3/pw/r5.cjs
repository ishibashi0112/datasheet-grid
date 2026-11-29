// 最小再現 5 を叩く
const { chromium } = require('playwright');
(async () => {
  const url = (process.env.BASE || 'http://127.0.0.1:5603') + '/repro5.html';
  const browser = await chromium.launch();
  const page = await (await browser.newContext({ viewport: { width: 900, height: 600 }, deviceScaleFactor: 1 })).newPage();
  const logs = [];
  page.on('console', (m) => logs.push(`[${m.type()}] ${m.text()}`));
  page.on('pageerror', (e) => logs.push(`[pageerror] ${e.message}`));
  await page.goto(url);
  await page.waitForSelector('[role="gridcell"]');
  const info = () => page.evaluate(() => ({
    groups: [...document.querySelectorAll('.ssg-col-group-cell')].map((e) => { const b = e.getBoundingClientRect(); return `${e.getAttribute('data-ssg-col-group')}[${e.closest('[data-pane]').getAttribute('data-pane')}]:${Math.round(b.x)}-${Math.round(b.x + b.width)}`; }).join(' '),
    cols: window.__cols.map((c) => c.key + (c.pinned ? '@' + c.pinned : '')).join(' '),
  }));
  const box = (sel) => page.evaluate((sel) => { const b = document.querySelector(sel).getBoundingClientRect(); return { x: b.x, y: b.y, w: b.width, h: b.height }; }, sel);
  console.log('最初', JSON.stringify(await info()));
  const bh = await box('[role="columnheader"][data-ssg-col-key="b"]');
  await page.mouse.move(bh.x + bh.w / 2, bh.y + bh.h - 10);
  await page.waitForTimeout(200);
  const grip = await box('[role="columnheader"][data-ssg-col-key="b"] .ssg-header-grip');
  const idh = await box('[role="columnheader"][data-ssg-col-key="id"]');
  const from = { x: grip.x + grip.w / 2, y: grip.y + grip.h / 2 };
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  for (let i = 1; i <= 15; i++) { await page.mouse.move(from.x + (idh.x + idh.w - 6 - from.x) * i / 15, from.y); await page.waitForTimeout(30); }
  await page.waitForTimeout(300);
  await page.mouse.up();
  await page.waitForTimeout(600);
  console.log('B を左の固定ペインへドラッグ', JSON.stringify(await info()));
  // 列メニュー → 列の固定 → 固定しない
  const bh2 = await box('[role="columnheader"][data-ssg-col-key="b"]');
  await page.mouse.move(bh2.x + bh2.w / 2, bh2.y + bh2.h - 10);
  await page.waitForTimeout(200);
  await page.click('[role="columnheader"][data-ssg-col-key="b"] button[aria-haspopup="menu"]');
  await page.waitForTimeout(300);
  await page.hover('[role="menu"] [role^="menuitem"]:has-text("列の固定")');
  await page.waitForTimeout(300);
  await page.click('[role="menu"] [role^="menuitem"]:has-text("固定しない")');
  await page.waitForTimeout(600);
  console.log('列メニューで固定を外す', JSON.stringify(await info()));
  await page.screenshot({ path: __dirname + '/shots/r5-unpinned.png' });
  console.log(logs.filter((l) => !l.includes('[vite]') && !l.includes('DevTools')).join('\n'));
  await browser.close();
})();
