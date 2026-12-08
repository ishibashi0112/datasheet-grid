// Scenario 6: note save failure + writing again during the failing save; reload persistence; clipboard permission denied
const L = require('./lib');
const { launch, gotoGrid, clickCell, menuItems, clickMenuItem, notes, SHOTS } = L;
const dlg = (page) => page.locator('[role="dialog"].ssg-note-editor');
(async () => {
  const mac = process.env.MAC === '1';
  const mod = mac ? 'Meta' : 'Control';
  let { browser, page, logs, context } = await launch({ mac });
  await page.goto(L.BASE + '/orders'); await page.evaluate(() => localStorage.clear());
  await gotoGrid(page, '/orders?fail=1');
  // write a note -> save fails after 200-500ms -> rollback
  await clickCell(page, 'o-1', 'customer');
  await page.keyboard.press('Shift+F2');
  await dlg(page).waitFor();
  await page.keyboard.type('first');
  await page.keyboard.press(`${mod}+Enter`);
  await page.waitForTimeout(50);
  // write again on the same cell while the save is in flight
  await page.keyboard.press('Shift+F2');
  await dlg(page).waitFor();
  console.log('reopened during save, prefilled', JSON.stringify(await dlg(page).locator('textarea').inputValue()));
  await page.keyboard.type(' second');
  await page.waitForTimeout(800); // first save fails + rollback while editor open
  console.log('after rollback while open: notes', JSON.stringify((await notes(page)).filter((n) => n.rowKey === 'o-1')), 'editor value', JSON.stringify(await dlg(page).locator('textarea').inputValue().catch(() => 'closed')));
  await page.keyboard.press(`${mod}+Enter`);
  await page.waitForTimeout(800);
  const ch = await page.evaluate(() => window.__mn2.notesChanges.map((c) => c.change));
  console.log('changes', JSON.stringify(ch.map((c) => [c.type, c.note?.text ?? null, c.previous?.text ?? null])));
  console.log('final notes o-1', JSON.stringify((await notes(page)).filter((n) => n.rowKey === 'o-1')), 'toasts', JSON.stringify(await page.evaluate(() => window.__mn2.toasts)));
  await page.screenshot({ path: `${SHOTS}/s6-fail.png` });
  await browser.close();

  // reload persistence
  ({ browser, page, logs, context } = await launch({ mac }));
  await page.goto(L.BASE + '/orders'); await page.evaluate(() => localStorage.clear());
  await gotoGrid(page, '/orders?fail=0');
  await clickCell(page, 'o-7', 'status');
  await page.keyboard.press('Shift+F2');
  await dlg(page).waitFor();
  await page.keyboard.type('persist me');
  await page.keyboard.press(`${mod}+Enter`);
  await page.waitForTimeout(800);
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForSelector('.ssg-body-cell');
  await page.waitForTimeout(500);
  const m = await page.evaluate(() => document.querySelector('.ssg-body-row[data-row-key="o-7"] [data-ssg-col-key="status"]').getAttribute('aria-description'));
  console.log('after reload o-7 status note', JSON.stringify(m));
  console.log(logs.filter((l) => !/HMR|Fast Refresh|DevTools/.test(l)).join('\n'));
  await browser.close();

  // clipboard read denied
  const { chromium } = require('playwright');
  const b2 = await chromium.launch();
  const ctx2 = await b2.newContext({ viewport: { width: 1280, height: 800 } });
  const p2 = await ctx2.newPage();
  const logs2 = [];
  p2.on('console', (m) => logs2.push(`[${m.type()}] ${m.text()}`));
  p2.on('pageerror', (e) => logs2.push(`[pageerror] ${e.message}`));
  await gotoGrid(p2, '/orders?fail=0');
  await clickCell(p2, 'o-3', 'customer', { button: 'right' });
  await p2.waitForTimeout(200);
  console.log('no-permission paste item', JSON.stringify((await menuItems(p2)).filter((i) => /Paste|Press/.test(i))));
  await clickMenuItem(p2, 'Paste');
  await p2.waitForTimeout(800);
  const notice = await p2.evaluate(() => [...document.querySelectorAll('[role="status"], [role="alert"], .ssg-paste-notice, [class*="notice"]')].map((e) => e.className + ':' + e.textContent).slice(0, 5));
  console.log('notice', JSON.stringify(notice), 'menus', await p2.locator('[role="menu"]').count());
  await p2.screenshot({ path: `${SHOTS}/s6-paste-denied.png` });
  console.log(logs2.filter((l) => !/HMR|Fast Refresh|DevTools/.test(l)).join('\n'));
  await b2.close();
})();
