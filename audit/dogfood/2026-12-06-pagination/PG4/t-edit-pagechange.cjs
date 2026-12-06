// 編集中・IME 変換中にページを替える → 正しい行に確定するか
const { chromium } = require('playwright');
const URL = process.env.URL || 'http://localhost:5684/';

(async () => {
  const browser = await chromium.launch();
  const context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  const page = await context.newPage();
  const logs = [];
  page.on('console', (m) => logs.push(`[${m.type()}] ${m.text()}`));
  page.on('pageerror', (e) => logs.push(`[pageerror] ${e.message}`));
  await page.goto(URL);
  await page.waitForFunction(() => window.__pg4?.main.current && !document.querySelector('[role="grid"][aria-busy="true"]'), null, { timeout: 10000 });
  await page.waitForTimeout(500);
  const cdp = await context.newCDPSession(page);
  const row = (id) => page.evaluate((id) => window.__pg4.rows().find((r) => r.id === id), id);
  const st = () => page.evaluate(() => ({ info: window.__pg4.main.current.getPageInfo().page, active: window.__pg4.main.current.getActiveCell(), changes: window.__pg4.rowsChanges.map((c) => c.changedIds.join(',')) }));
  const next = page.locator('.app > .grid-wrap .ssg-pager-button--next');

  // 1) 3 ページ目でメモを編集中(打ちかけ)に › をマウスで押す
  await page.evaluate(() => window.__pg4.main.current.setPage(2));
  await page.waitForTimeout(300);
  await page.locator('.app > .grid-wrap [role="gridcell"]', { hasText: 'E0043' }).first().click();
  for (let i = 0; i < 5; i++) await page.keyboard.press('ArrowRight');
  await page.keyboard.press('F2');
  await page.keyboard.press('End');
  await page.keyboard.type('(編集中)');
  await next.click();
  await page.waitForTimeout(400);
  console.log('1) E0043 memo:', (await row('E0043')).memo, '| E0063 memo:', (await row('E0063')).memo, JSON.stringify(await st()));

  // 2) IME 変換中に › を押す
  await page.keyboard.press('ArrowDown');
  await cdp.send('Input.imeSetComposition', { text: 'へんかんちゅう', selectionStart: 7, selectionEnd: 7 });
  await page.waitForTimeout(150);
  const before = await st();
  await next.click();
  await page.waitForTimeout(400);
  const after = await st();
  console.log('2) before', JSON.stringify(before), 'after', JSON.stringify(after));
  console.log('   E0062:', JSON.stringify(await row('E0062')), 'E0081:', JSON.stringify(await row('E0081')), 'E0082:', JSON.stringify(await row('E0082')));
  console.log('   ime input value:', await page.evaluate(() => document.querySelector('.ssg-ime-input')?.value), 'focus:', await page.evaluate(() => document.activeElement?.className));
  await page.screenshot({ path: 'shots/32-ime-then-page.png' });
  // 変換を確定させる(ページを替えた後に)
  await cdp.send('Input.insertText', { text: '変換中' });
  await page.waitForTimeout(300);
  const ed = await page.evaluate(() => ({ cls: document.activeElement?.className, val: document.activeElement?.value }));
  console.log('   after insertText:', JSON.stringify(ed), JSON.stringify(await st()));
  await page.keyboard.press('Enter');
  await page.waitForTimeout(300);
  console.log('   after Enter:', JSON.stringify(await st()));
  const changed = await page.evaluate(() => window.__pg4.rows().filter((r) => r.memo.includes('変換') || r.name.includes('変換')).map((r) => r.id));
  console.log('   rows containing 変換:', JSON.stringify(changed));

  // 3) select エディタを開いたまま › を押す
  await page.evaluate(() => window.__pg4.main.current.setPage(10));
  await page.waitForTimeout(300);
  await page.locator('.app > .grid-wrap [role="gridcell"]', { hasText: 'E0201' }).first().click();
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('Enter');
  await page.waitForTimeout(200);
  await page.keyboard.press('ArrowDown');
  await page.waitForTimeout(100);
  console.log('3) editing select:', await page.evaluate(() => document.activeElement?.className));
  const deptBefore = (await row('E0201')).dept;
  await next.click();
  await page.waitForTimeout(400);
  console.log('   E0201 dept', deptBefore, '->', (await row('E0201')).dept, '| E0221 dept', (await row('E0221')).dept, JSON.stringify(await st()));
  console.log('LOGS', logs.filter((l) => !l.includes('[vite]') && !l.includes('DevTools')).join('\n'));
  await browser.close();
})();
