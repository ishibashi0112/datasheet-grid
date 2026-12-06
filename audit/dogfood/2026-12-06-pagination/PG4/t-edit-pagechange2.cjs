// IME 変換中に › を押す / select の候補を ↓ で動かしてから › と 別のセル を押す(比べる)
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
  const st = () => page.evaluate(() => ({ page: window.__pg4.main.current.getPageInfo().page, active: window.__pg4.main.current.getActiveCell() }));
  const next = page.locator('.app > .grid-wrap .ssg-pager-button--next');
  const cell = (text) => page.locator('.app > .grid-wrap [role="gridcell"]', { hasText: text }).first();

  // A) IME 変換中(エディタを開く前)に › を押す
  await page.evaluate(() => window.__pg4.main.current.setPage(2));
  await page.waitForTimeout(300);
  await cell('E0043').click();
  await page.keyboard.press('ArrowRight'); // 氏名
  console.log('A focus:', await page.evaluate(() => document.activeElement?.className), JSON.stringify(await st()));
  await cdp.send('Input.imeSetComposition', { text: 'すずき', selectionStart: 3, selectionEnd: 3 });
  await page.waitForTimeout(200);
  await page.screenshot({ path: 'shots/33-ime-composing-p3.png' });
  await next.click();
  await page.waitForTimeout(400);
  console.log('A after ›:', JSON.stringify(await st()), 'focus:', await page.evaluate(() => document.activeElement?.className), 'ime value:', await page.evaluate(() => document.querySelector('.app .ssg-ime-input')?.value));
  await page.screenshot({ path: 'shots/34-ime-after-next.png' });
  const nameBefore = (await row('E0043')).name;
  await cdp.send('Input.insertText', { text: '鈴木' });
  await page.waitForTimeout(300);
  console.log('A after insertText: focus', await page.evaluate(() => `${document.activeElement?.className} val=${document.activeElement?.value}`));
  console.log('A E0043 name', nameBefore, '->', (await row('E0043')).name, '| rows with 鈴木 changed:', await page.evaluate(() => window.__pg4.rowsChanges.length));

  // B) select を ↓ で動かして 同じページの別のセルを押す
  await page.evaluate(() => window.__pg4.main.current.setPage(10));
  await page.waitForTimeout(300);
  await cell('E0201').click();
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('Enter');
  await page.waitForTimeout(150);
  await page.keyboard.press('ArrowDown');
  const d0 = (await row('E0201')).dept;
  await cell('E0205').click();
  await page.waitForTimeout(300);
  console.log('B select ↓ then click other cell: E0201 dept', d0, '->', (await row('E0201')).dept);

  // C) select を ↓ で動かして › を押す
  await cell('E0202').click();
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('Enter');
  await page.waitForTimeout(150);
  await page.keyboard.press('ArrowDown');
  const d1 = (await row('E0202')).dept;
  await next.click();
  await page.waitForTimeout(300);
  console.log('C select ↓ then ›: E0202 dept', d1, '->', (await row('E0202')).dept, JSON.stringify(await st()));

  // D) text を打ちかけで 外のボタン(社員番号の欄)を押す
  await page.evaluate(() => window.__pg4.main.current.setPage(10));
  await page.waitForTimeout(300);
  await cell('E0203').click();
  for (let i = 0; i < 5; i++) await page.keyboard.press('ArrowRight');
  await page.keyboard.type('打ちかけ');
  await page.locator('.finder input').click();
  await page.waitForTimeout(300);
  console.log('D text typing then click outside: E0203 memo =', (await row('E0203')).memo);
  console.log('LOGS', logs.filter((l) => !l.includes('[vite]') && !l.includes('DevTools')).join('\n'));
  await browser.close();
})();
