const L = require('./lib.cjs');
(async () => {
  await L.resetServer();
  const { browser, page, logs } = await L.open('/');
  await (await L.cellLocator(page, 'INQ-00005', 'subject')).click();
  await page.keyboard.press('Control+h');
  await page.waitForSelector(L.F.repl);
  await page.keyboard.type('Kobe Marine');
  await L.waitCount(page);
  await page.keyboard.press('Tab'); // to ↑?
  const order = [];
  for (let i = 0; i < 8; i++) {
    order.push(await page.evaluate(() => { const a = document.activeElement; return (a.getAttribute('aria-label') || a.textContent || a.className).slice(0, 30); }));
    await page.keyboard.press('Tab');
  }
  console.log('tab order from query:', order);
  // focus the replacement input and type, then Tab to Replace all
  await page.focus(L.F.repl);
  await page.keyboard.type('Kobe Marine Co.');
  await page.evaluate(() => {
    window.__focusLog = [];
    document.addEventListener('focusin', (e) => window.__focusLog.push('in:' + (e.target.getAttribute('aria-label') || e.target.textContent || e.target.className).slice(0, 30)), true);
    document.addEventListener('focusout', (e) => window.__focusLog.push('out:' + (e.target.getAttribute('aria-label') || e.target.textContent || e.target.className).slice(0, 30)), true);
  });
  await page.keyboard.press('Tab'); // Replace
  await page.keyboard.press('Tab'); // Replace all
  await page.keyboard.press('Enter');
  await page.waitForTimeout(800);
  console.log('focus log', await page.evaluate(() => window.__focusLog));
  console.log('state', await L.findState(page), 'active=', await page.evaluate(() => document.activeElement.tagName + '.' + document.activeElement.className));
  await page.keyboard.press('Escape');
  await page.waitForTimeout(200);
  console.log('after Esc bar open?', !!(await L.findState(page)));
  await page.keyboard.press('Control+z');
  await page.waitForTimeout(300);
  console.log('after Ctrl+Z unsaved', (await L.appState(page)).unsavedRows);
  await (await L.cellLocator(page, 'INQ-00001', 'subject')).click();
  await page.keyboard.press('Control+z');
  await page.waitForTimeout(300);
  console.log('after click + Ctrl+Z unsaved', (await L.appState(page)).unsavedRows);
  console.log(logs.filter((l) => !/DevTools|HMR/.test(l)).join('\n'));
  await browser.close();
})();
