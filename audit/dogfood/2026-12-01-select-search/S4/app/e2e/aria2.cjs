const { open, clickCell, imeType, partQueryFor, cellText } = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await open();
  const cdp = await page.context().newCDPSession(page);
  const attrs = () => page.evaluate(() => { const a = document.activeElement; const ad = a.getAttribute('aria-activedescendant'); return { expanded: a.getAttribute('aria-expanded'), controls: a.getAttribute('aria-controls'), ad, adExists: ad ? !!document.getElementById(ad) : null, ctrlExists: a.getAttribute('aria-controls') ? !!document.getElementById(a.getAttribute('aria-controls')) : null, popCls: document.querySelector('.ssg-select-editor-popover')?.className.replace(/ssg-select-editor-popover/g, '~'), status: document.querySelector('.ssg-select-editor-popover [role=status], .ssg-select-editor-popover [role=alert]')?.textContent ?? null, opts: document.querySelectorAll('[role=option]').length }; });
  // allowFreeText: 打っている間
  await clickCell(page, 'IN-00002', 'inspector');
  await imeType(page, cdp, 'さ', 'さ');
  await page.waitForTimeout(250);
  console.log('freeText typing', await attrs());
  await page.keyboard.press('ArrowDown');
  console.log('freeText ↓', await attrs());
  await page.keyboard.press('Escape');
  // loadOptions 打ち直し中
  await page.evaluate(() => { window.__serverSettings.delayMs = 2000; });
  const eq = await cellText(page, 'IN-00003', 'equipmentId');
  const [k, t] = partQueryFor(eq);
  await clickCell(page, 'IN-00003', 'partId');
  await imeType(page, cdp, k, t);
  await page.waitForTimeout(2600);
  console.log('loaded', await attrs());
  await page.keyboard.type('x');
  await page.waitForTimeout(400);
  console.log('retyping (loading)', await attrs());
  await page.waitForTimeout(2200);
  console.log('after load (no match)', await attrs());
  await page.keyboard.press('Backspace');
  await page.waitForTimeout(400);
  console.log('Backspace loading', await attrs());
  await page.waitForTimeout(2200);
  console.log('loaded again', await attrs());
  await page.keyboard.press('Escape');
  await browser.close();
})();
