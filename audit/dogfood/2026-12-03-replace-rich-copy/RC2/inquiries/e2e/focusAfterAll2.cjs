const L = require('./lib.cjs');
(async () => {
  for (const mode of ['keyboard', 'mouse', 'enter-in-input-last-hit']) {
    await L.resetServer();
    const { browser, page, logs } = await L.open('/');
    await (await L.cellLocator(page, 'INQ-00005', 'subject')).click();
    await page.keyboard.press('Control+h');
    await page.waitForSelector(L.F.repl);
    const q = mode === 'enter-in-input-last-hit' ? 'INQ-00005 does not exist' : 'Kobe Marine Supply';
    await page.keyboard.type(mode === 'enter-in-input-last-hit' ? 'Feature request: dark mode' : q);
    await L.waitCount(page);
    await page.focus(L.F.repl);
    await page.keyboard.type(mode === 'enter-in-input-last-hit' ? 'Feature request: dark theme' : 'Kobe Marine Co., Ltd.');
    if (mode === 'keyboard') { await page.keyboard.press('Tab'); await page.keyboard.press('Tab'); await page.keyboard.press('Enter'); }
    else if (mode === 'mouse') { await (await L.btn(page, 'Replace all')).click(); }
    else {
      // press Enter in the replacement input until no hits remain
      for (let i = 0; i < 200; i++) {
        const st = await L.findState(page);
        if (!st || st.count === 'No results') break;
        await page.keyboard.press('Enter');
        await page.waitForTimeout(30);
      }
    }
    await page.waitForTimeout(800);
    const st = await L.findState(page);
    const active = await page.evaluate(() => document.activeElement.tagName + '.' + document.activeElement.className + ' ' + (document.activeElement.getAttribute('aria-label') || ''));
    await page.keyboard.press('Escape');
    await page.waitForTimeout(200);
    const barAfterEsc = !!(await L.findState(page));
    const before = (await L.appState(page)).unsavedRows;
    await page.keyboard.press('Control+z');
    await page.waitForTimeout(300);
    const after = (await L.appState(page)).unsavedRows;
    console.log(mode, { msg: st.msg, count: st.count, active, barStillOpenAfterEsc: barAfterEsc, unsavedBeforeUndo: before, unsavedAfterCtrlZ: after });
    await browser.close();
  }
})();
