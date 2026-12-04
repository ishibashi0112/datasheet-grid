// 比べている間(「比べています…」)に操作する。CPU を 4 倍遅くして窓を広げる。
const { chromium } = require('playwright');
const { shot, sleep, BASE } = require('./lib.cjs');
const expected = (page) => page.evaluate(() => {
  const keys = ['name', 'category', 'maker', 'spec', 'unit', 'price', 'cost', 'stock', 'supplier', 'updatedAt', 'status', 'code'];
  const b = new Map(window.__app.baseline().map((r) => [r.code, r]));
  const rows = window.__app.rows();
  const now = new Set(rows.map((r) => r.code));
  let cells = 0, changedRows = 0, added = 0;
  for (const r of rows) { const o = b.get(r.code); if (!o) { added++; continue; } let c = 0; for (const k of keys) if (!Object.is(o[k], r[k])) c++; if (c) { changedRows++; cells += c; } }
  const removed = [...b.keys()].filter((k) => !now.has(k)).length;
  const ch = window.__app.grid().getChanges();
  return { mine: `追加 ${added} 行・削除 ${removed} 行・変更 ${cells} セル(${changedRows} 行)`, getChanges: `追加 ${ch.addedCount} 行・削除 ${ch.removedCount} 行・変更 ${ch.cellCount} セル(${ch.rowCount} 行)`, bar: document.querySelector('.ssg-bar-chip--diff')?.textContent };
});
(async () => {
  const action = process.env.ACTION || 'scroll';
  const browser = await chromium.launch();
  const context = await browser.newContext({ viewport: { width: 1500, height: 900 }, deviceScaleFactor: 1 });
  const page = await context.newPage();
  const logs = [];
  page.on('console', (m) => logs.push(`[${m.type()}] ${m.text()}`));
  page.on('pageerror', (e) => logs.push(`[pageerror] ${e.message}`));
  const cdp = await context.newCDPSession(page);
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: Number(process.env.RATE || 4) });
  await page.goto(BASE + '?initial=imported&deco=200');
  await page.waitForFunction(() => /比べています/.test(document.querySelector('.ssg-bar-chip--diff')?.textContent ?? ''), null, { polling: 10, timeout: 60000 });
  const t0 = Date.now();
  if (action === 'scroll') {
    await page.mouse.move(700, 500);
    for (let i = 0; i < 10; i++) { await page.mouse.wheel(0, 2000); await sleep(30); }
  } else if (action === 'edit') {
    await page.locator('.ssg-body-row[data-row-key="P000003"] [data-ssg-col-key="stock"]').click();
    await page.keyboard.type('4321');
    await page.keyboard.press('Enter');
  } else if (action === 'sort') {
    await page.keyboard.down('Shift'); await page.locator('.ssg-header-cell', { hasText: '在庫数' }).first().click(); await page.keyboard.up('Shift');
  } else if (action === 'reimport') {
    await page.click('[data-testid=import-sample]');
  } else if (action === 'nav') {
    await page.locator('.ssg-bar-diff-nav-btn').nth(1).click({ timeout: 2000 }).catch((e) => console.log('nav click failed (disabled?)', e.message.split('\n')[0]));
  } else if (action === 'changedOnly') {
    await page.click('[data-testid=opt-changed-only]');
  }
  const midBar = await page.evaluate(() => document.querySelector('.ssg-bar-chip--diff')?.textContent);
  await shot(page, '11-during-' + action);
  console.log(action, 'acted in', Date.now() - t0, 'ms; bar right after:', midBar);
  await page.waitForFunction(() => !/比べています/.test(document.querySelector('.ssg-bar-chip--diff')?.textContent ?? ''), null, { polling: 20, timeout: 60000 });
  await sleep(2500);
  console.log(JSON.stringify(await expected(page)));
  const ac = await page.evaluate(() => window.__app.grid().getActiveCell());
  console.log('active', JSON.stringify(ac), 'rows in view sample', await page.evaluate(() => [...document.querySelectorAll('.ssg-body-row[data-pane="center"]')].slice(0, 3).map((r) => r.getAttribute('data-row-key') + ':' + r.className).join(' ')));
  await shot(page, '11-after-' + action);
  console.log(logs.filter((l) => !/DevTools/.test(l)).join('\n'));
  await browser.close();
})();
