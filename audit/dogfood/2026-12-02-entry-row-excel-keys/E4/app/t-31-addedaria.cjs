const { open } = require('./t-common.cjs');
(async () => {
  const { browser, page } = await open();
  const k = page.keyboard;
  await page.locator('.ssg-shell').focus();
  await k.press('ArrowDown'); await k.press('Control+End'); await k.press('ArrowDown'); await k.press('Home');
  await k.type('2026-12-24'); await k.press('Enter');
  await k.press('ArrowUp');
  // 既存の行のセルも直す
  await k.press('ArrowUp'); await k.press('ArrowRight'); await k.press('ArrowRight'); await k.type('10:10'); await k.press('Enter');
  await page.waitForTimeout(200);
  console.log(await page.evaluate(() => [...document.querySelectorAll('.ssg-row-header-cell--added, .ssg-row-header-cell--unsaved, .ssg-row-header-cell--new')].map((h) => `${h.className.replace(/ssg-/g, '')} label=${h.getAttribute('aria-label')} desc=${h.getAttribute('aria-description')} text=${h.textContent}`).join('\n')));
  const cdp = await page.context().newCDPSession(page);
  const { nodes } = await cdp.send('Accessibility.getFullAXTree');
  const rh = nodes.filter((n) => n.role?.value === 'rowheader').slice(-4).map((n) => `${n.name?.value} / ${n.description?.value ?? ''}`);
  console.log('AX rowheaders', JSON.stringify(rh));
  await browser.close();
})();
