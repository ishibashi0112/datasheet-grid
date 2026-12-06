// 行がある間の loading(再読み込み): 編集・IME・貼り付け・Delete が止まるか、ページとアクティブセルは残るか
const { chromium } = require('playwright');
const URL = process.env.URL || 'http://localhost:5684/';

(async () => {
  const browser = await chromium.launch();
  const context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  await context.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: URL.replace(/\/$/, '') });
  const page = await context.newPage();
  const logs = [];
  page.on('console', (m) => logs.push(`[${m.type()}] ${m.text()}`));
  page.on('pageerror', (e) => logs.push(`[pageerror] ${e.message}`));
  await page.goto(URL);
  // 最初の読み込み中に Tab でグリッドへ入り矢印キー・打鍵・IME
  await page.waitForFunction(() => window.__pg4?.main.current);
  await page.waitForTimeout(200);
  await page.locator('.app > .grid-wrap .ssg-bar-input').focus();
  await page.keyboard.press('Tab');
  console.log('focus during first loading:', await page.evaluate(() => document.activeElement?.className));
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('ArrowRight');
  await page.keyboard.type('abc');
  await page.keyboard.press('Enter');
  console.log('active during first loading:', JSON.stringify(await page.evaluate(() => window.__pg4.main.current.getActiveCell())));
  // 骨組みの行を押す
  await page.locator('.app > .grid-wrap .ssg-scroll-container').click({ position: { x: 250, y: 100 } });
  console.log('after click skeleton:', JSON.stringify(await page.evaluate(() => window.__pg4.main.current.getActiveCell())));
  await page.waitForFunction(() => !document.querySelector('[role="grid"][aria-busy="true"]'), null, { timeout: 10000 });
  await page.waitForTimeout(800);
  console.log('after first load active:', JSON.stringify(await page.evaluate(() => window.__pg4.main.current.getActiveCell())), 'rowsChanges:', await page.evaluate(() => window.__pg4.rowsChanges.length));

  // 5 ページ目でセルを押してから 再読み込み
  await page.evaluate(() => window.__pg4.main.current.setPage(4));
  await page.waitForTimeout(400);
  await page.locator('.app > .grid-wrap [role="gridcell"]', { hasText: 'E0086' }).first().click();
  await page.keyboard.press('ArrowRight');
  const before = await page.evaluate(() => ({ active: window.__pg4.main.current.getActiveCell(), info: window.__pg4.main.current.getPageInfo(), logLen: window.__pg4.pageLog.length }));
  console.log('before reload:', JSON.stringify(before));
  await page.evaluate(() => (window.__pg4Server.fetchDelay = 3000));
  await page.locator('.actions button', { hasText: '再読み込み' }).click();
  await page.waitForTimeout(200);
  await page.screenshot({ path: 'shots/30-reloading.png' });
  const cdp = await context.newCDPSession(page);
  const tryOps = async () => {
    const res = {};
    // F2 / Enter / 打鍵
    await page.keyboard.press('F2');
    await page.waitForTimeout(100);
    res.f2Editing = await page.evaluate(() => document.activeElement?.className.includes('editor'));
    await page.keyboard.press('Escape');
    await page.keyboard.type('x');
    await page.waitForTimeout(100);
    res.typeEditing = await page.evaluate(() => document.activeElement?.className.includes('editor'));
    await page.keyboard.press('Escape');
    // IME
    await cdp.send('Input.imeSetComposition', { text: 'たなか', selectionStart: 3, selectionEnd: 3 });
    await page.waitForTimeout(100);
    res.imeComposeShown = await page.evaluate(() => !!document.querySelector('.ssg-ime-composition, [class*="ime-composition"], [class*="ime-preview"]'));
    await cdp.send('Input.insertText', { text: '田中' });
    await page.waitForTimeout(150);
    res.imeEditing = await page.evaluate(() => document.activeElement?.className + ' value=' + (document.activeElement?.value ?? ''));
    await page.keyboard.press('Escape');
    // Delete / 貼り付け
    await page.keyboard.press('Delete');
    await page.evaluate(() => navigator.clipboard.writeText('貼り付け'));
    await page.keyboard.press('Control+v');
    await page.waitForTimeout(150);
    // ダブルクリック
    await page.locator('.app > .grid-wrap [role="gridcell"]', { hasText: 'E0087' }).first().dblclick();
    await page.waitForTimeout(150);
    res.dblEditing = await page.evaluate(() => document.activeElement?.className);
    res.rowsChanges = await page.evaluate(() => window.__pg4.rowsChanges.length);
    res.busy = await page.evaluate(() => document.querySelector('.app > .grid-wrap [role="grid"]').getAttribute('aria-busy'));
    return res;
  };
  console.log('ops during reload:', JSON.stringify(await tryOps(), null, 1));
  await page.waitForFunction(() => !document.querySelector('[role="grid"][aria-busy="true"]'), null, { timeout: 10000 });
  await page.waitForTimeout(500);
  const after = await page.evaluate(() => ({ active: window.__pg4.main.current.getActiveCell(), info: window.__pg4.main.current.getPageInfo(), log: window.__pg4.pageLog.slice(-3).map((p) => p.info.page), focus: document.activeElement?.className, ime: document.querySelector('.ssg-ime-input')?.value }));
  console.log('after reload:', JSON.stringify(after));
  // 読み込みが終わった直後に打てるか
  await page.keyboard.type('z');
  await page.waitForTimeout(150);
  console.log('type after reload:', await page.evaluate(() => document.activeElement?.className + ' value=' + (document.activeElement?.value ?? '')));
  await page.keyboard.press('Escape');
  console.log('LOGS', logs.filter((l) => !l.includes('[vite]') && !l.includes('DevTools')).join('\n'));
  await browser.close();
})();
