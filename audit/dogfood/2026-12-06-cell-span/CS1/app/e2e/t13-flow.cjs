const { chromium } = require('playwright');
const { shot, state, clickCell, logSince, logLen, BASE } = require('./lib.cjs');
(async () => {
  const pr = (...a) => console.log(...a.map((x) => typeof x === 'string' ? x : JSON.stringify(x)));
  const browser = await chromium.launch();
  const context = await browser.newContext({ viewport: { width: 1400, height: 900 } });
  await context.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: BASE });
  const page = await context.newPage();
  const logs = []; page.on('console', (m) => logs.push(`[${m.type()}] ${m.text()}`)); page.on('pageerror', (e) => logs.push(`[pageerror] ${e.message}`));
  await page.goto(BASE);
  await page.waitForTimeout(300);
  await shot(page, 't13-initial-loading');
  pr('loading skeleton', await page.evaluate(() => ({ loading: !!document.querySelector('.ssg-root--loading'), spanned: document.querySelectorAll('.ssg-body-cell--spanned').length, busy: document.querySelector('[aria-busy]')?.getAttribute('aria-busy') })));
  await page.waitForFunction(() => window.__rows && window.__rows().length > 0 && !document.querySelector('.ssg-root--loading'));
  // 直す
  await clickCell(page, 50, 'team'); // 第二チーム 40..79
  await page.keyboard.press('F2'); await page.keyboard.press('Control+a'); await page.keyboard.type('営業2課'); await page.keyboard.press('Enter'); await page.waitForTimeout(300);
  await clickCell(page, 6, 'active'); await page.keyboard.press('Space'); await page.waitForTimeout(300);
  pr('unsaved', await page.textContent('[data-testid=unsaved]'), await page.evaluate(() => { const c = window.__grid.getChanges(); return { rowCount: c.rowCount, cellCount: c.cellCount }; }));
  // 失敗する保存
  await page.evaluate(() => { window.__forceSaveFail = true; });
  await page.click('[data-testid=save]'); await page.waitForTimeout(1200);
  pr('after failed save', await page.textContent('[data-testid=unsaved]'), await page.evaluate(() => [...document.querySelectorAll('.mantine-Notification-root')].map((n) => n.textContent)));
  await shot(page, 't13-save-failed');
  // 保存を待つ間に直す
  await page.evaluate(() => { window.__forceSaveFail = false; window.__forceSaveOk = true; });
  await page.click('[data-testid=save]');
  await page.waitForTimeout(100);
  await clickCell(page, 60, 'memo'); await page.keyboard.type('saving中'); await page.keyboard.press('Enter');
  await page.waitForTimeout(1200);
  pr('after ok save', await page.textContent('[data-testid=unsaved]'), await page.evaluate(() => window.__saveLog.at(-1).length), await page.evaluate(() => window.__grid.getChanges().rows.map((r) => [r.rowKey, r.columnKeys])));
  // 再読み込み(行があるときの loading)
  await page.click('text=再読み込み'); await page.waitForTimeout(200);
  pr('reload loading', await page.evaluate(() => ({ loading: !!document.querySelector('.ssg-root--loading'), spanned: document.querySelectorAll('.ssg-body-cell--spanned').length })));
  await clickCell(page, 10, 'dept'); await page.keyboard.press('Delete'); await page.keyboard.type('x');
  await page.waitForTimeout(100);
  await shot(page, 't13-reload');
  await page.waitForTimeout(1200);
  pr('after reload', await page.textContent('[data-testid=unsaved]'), await page.evaluate(() => ({ dept0: window.__rows()[0].dept, team40: window.__rows()[39].team, memo60: window.__rows()[59].memo, ae: document.activeElement.tagName })));
  console.log('LOGS', logs.filter((l) => !l.includes('[vite]') && !l.includes('DevTools')).join('\n'));
  await browser.close();
})();
