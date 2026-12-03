const L = require('./lib.cjs');
(async () => {
  await L.resetServer();
  const { browser, page, logs } = await L.open('/');
  // 1) scope survives refresh?
  await (await L.cellLocator(page, 'INQ-00001', 'customer')).click();
  await (await L.cellLocator(page, 'INQ-00030', 'customer')).click({ modifiers: ['Shift'] });
  await page.keyboard.press('Control+h');
  await page.waitForSelector(L.F.repl);
  await page.click(L.F.check);
  await page.fill(L.F.query, 'Kyoto Craft Works');
  await L.waitCount(page);
  console.log('scoped', await L.findState(page));
  await page.fill(L.F.repl, 'Kyoto Craft Works Ltd.');
  await (await L.btn(page, 'Replace')).click();
  await page.waitForTimeout(300);
  console.log('after replace (scoped)', await L.findState(page), 'overlay', await page.evaluate(() => document.querySelectorAll('.ssg-find-scope-overlay').length));
  await page.selectOption('[data-testid="sim"]', 'ok');
  await page.click('[data-testid="btn-save"]');
  await page.waitForFunction(() => window.__rc2.refreshes > 0, null, { timeout: 10000 });
  await page.waitForTimeout(600);
  console.log('after save+refresh', await L.findState(page), 'overlay', await page.evaluate(() => document.querySelectorAll('.ssg-find-scope-overlay').length));
  // replace all in scope after refresh: limited to scope?
  await page.evaluate(() => { window.__rc2.rowsChanges.length = 0; });
  await (await L.btn(page, 'Replace all')).click();
  await page.waitForTimeout(600);
  const ch = (await L.appState(page)).rowsChanges.flatMap((c) => c.changed).map((c) => c.id);
  console.log('replace all after refresh changed', ch);
  // 2) toggle
  await page.click(L.F.toggle);
  await page.waitForTimeout(200);
  console.log('toggle ->', await page.evaluate(() => { const t = document.querySelector('.ssg-find-bar-toggle'); return { exp: t.getAttribute('aria-expanded'), label: t.getAttribute('aria-label'), replaceRow: !!document.querySelector('input[aria-label="Replacement text"]'), scope: document.querySelectorAll('.ssg-find-scope-overlay').length }; }));
  await page.click(L.F.toggle);
  await page.waitForTimeout(200);
  console.log('toggle again ->', await page.evaluate(() => { const t = document.querySelector('.ssg-find-bar-toggle'); return { exp: t.getAttribute('aria-expanded'), label: t.getAttribute('aria-label'), replVal: document.querySelector('input[aria-label="Replacement text"]')?.value, inSel: document.querySelector('.ssg-find-bar-check input')?.checked }; }));
  // 3) Ctrl+F while open with replace
  await page.focus(L.F.query);
  await page.keyboard.press('Control+f');
  await page.waitForTimeout(200);
  console.log('Ctrl+F in query while replace open ->', await L.findState(page));
  await page.keyboard.press('Control+h');
  await page.waitForTimeout(200);
  console.log('Ctrl+H in query ->', await L.findState(page));
  await page.focus(L.F.repl);
  await page.keyboard.press('Control+h');
  await page.waitForTimeout(200);
  console.log('Ctrl+H in replacement input ->', await L.findState(page));
  await page.keyboard.press('Escape');
  // 4) Ctrl+H in global filter
  await page.focus('input[placeholder="Filter all columns"]');
  const prevented = await page.evaluate(() => new Promise((res) => { document.addEventListener('keydown', (e) => setTimeout(() => res(e.defaultPrevented), 0), { once: true }); }));
  // can't await both; do differently
  console.log('LOGS\n' + logs.filter((l) => !/DevTools|HMR|503/.test(l)).join('\n'));
  await browser.close();
})().catch((e) => { console.error(e); process.exit(1); });
