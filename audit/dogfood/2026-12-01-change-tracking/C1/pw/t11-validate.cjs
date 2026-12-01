const L = require('./lib.cjs');
const log = (...a) => console.log(...a);
(async () => {
  const { browser, page, logs } = await L.open({ query: process.env.Q || '' });
  await L.setMode(page, 'ok', 300);
  // 単価に負の数(reject)
  await L.clickCell(page, 'P-00002', 'price');
  await page.keyboard.type('-10'); await page.keyboard.press('Enter'); await page.waitForTimeout(200);
  log('reject bubble', await page.locator('[role=alert]').allInnerTexts(), 'editor open', await page.locator('.ssg-cell-editor').count());
  await L.shot(page, '11-reject', { clip: { x: 700, y: 180, width: 600, height: 200 } });
  await page.keyboard.press('Escape'); await page.waitForTimeout(100);
  await L.checkMarks(page, 'after reject');
  // 品名を空に(mark)+ 並べ替え
  await L.typeInto(page, 'P-00004', 'stock', '1');
  await page.keyboard.press('Control+End'); await page.waitForTimeout(300);
  await page.keyboard.press('Home'); await page.waitForTimeout(100);
  // 最終行の品名へ(Home → 品番, 右へ 1)
  await page.keyboard.press('ArrowRight'); await page.keyboard.press('Delete'); await page.waitForTimeout(200);
  log('active', await page.evaluate(() => window.__grid.current.getActiveCell()));
  await page.keyboard.press('Control+Home'); await page.waitForTimeout(300);
  await page.locator('[data-testid=save]').click(); await page.waitForTimeout(500);
  log('notes', (await page.locator('.mantine-Notification-root').allInnerTexts()).map((t) => t.replace(/\n/g, ' | ')));
  log('active after save check', await page.evaluate(() => { const g = window.__grid.current; const a = g.getActiveCell(); return [a, document.activeElement?.className]; }));
  log('visible', (await L.visibleRowKeys(page)).slice(-3));
  await L.shot(page, '11-invalid-jump');
  // Enter でエディタ → 打って直す
  await page.keyboard.press('F2'); await page.keyboard.type('品名あり'); await page.keyboard.press('Enter'); await page.waitForTimeout(200);
  await page.locator('[data-testid=save]').click(); await page.waitForTimeout(800);
  log('notes2', (await page.locator('.mantine-Notification-root').allInnerTexts()).map((t) => t.replace(/\n/g, ' | ')));
  await L.checkMarks(page, 'after fix & save');
  await browser.close();
  console.log(logs.filter((l) => !l.includes('[vite]') && !l.includes('React DevTools')).join('\n'));
})();
