const { open, reset, SHOTS, state, cellR, addExpense } = require('./lib');
(async () => {
  await reset('never');
  const { browser, page, logs } = await open({ colorScheme: 'light', scale: 2 });
  const k = page.keyboard;
  await addExpense(page, { date: '2026-11-30', cat: 't', desc: 'Taxi to 札幌フーズ', amount: 3300 });
  await (await cellR(page, 'exp-00999', 'amount')).dblclick();
  await k.press('Control+A'); await k.type('12345'); await k.press('Enter');
  await page.evaluate(() => window.__grid.focusNewRow());
  await k.press('Tab'); await k.press('Tab'); await k.type('Draft row'); await k.press('Tab');
  await page.mouse.move(5, 5);
  await page.waitForTimeout(500);
  const addedKey = (await state(page)).changes.added[0].rowKey;
  const targets = [
    ['unsaved-cell', `[role=row][data-row-key="exp-00999"] [data-ssg-col-key="amount"]`],
    ['unsaved-rowheader', `[role=row][data-row-key="exp-00999"] [role=rowheader]`],
    ['added-rowheader', `[role=row][data-row-key="${addedKey}"] [role=rowheader]`],
    ['newrow-header', `[data-ssg-new-row] [role=rowheader]`],
    ['draft-amount', `[data-ssg-new-row] [data-ssg-col-key="amount"]`],
  ];
  for (const [name, sel] of targets) {
    await page.mouse.move(5, 5);
    await page.waitForTimeout(400);
    const loc = page.locator(sel).first();
    const b = await loc.boundingBox();
    await page.mouse.move(b.x + b.width / 2 - 2, b.y + b.height / 2 - 2, { steps: 4 });
    await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2, { steps: 2 });
    await page.waitForTimeout(1200);
    const tip = await page.evaluate(() => [...document.querySelectorAll('[role=tooltip]')].filter((t) => getComputedStyle(t).visibility !== 'hidden' && getComputedStyle(t).display !== 'none' && t.getBoundingClientRect().width > 0).map((t) => t.textContent));
    console.log(name, b && [Math.round(b.x), Math.round(b.y)], '=>', JSON.stringify(tip));
    await page.screenshot({ path: `${SHOTS}/tip-${name}.png`, clip: { x: Math.max(0, b.x - 150), y: Math.max(0, b.y - 80), width: 420, height: 160 } });
  }
  await browser.close();
})();
