const { open } = require('./lib.cjs');
(async () => {
  const { browser, page, logs, shot } = await open();
  const g = (fn) => page.evaluate((fn) => new Function('grid', fn)(window.__grid), fn);
  // set an active cell first
  await page.mouse.click(400, 290);
  console.log('before: sel', JSON.stringify(await g('return grid.getSelection()')), 'active', JSON.stringify(await g('return grid.getActiveCell()')));
  const btn = page.locator('[data-testid="lock-q1"]');
  console.log('btn text', await btn.textContent());
  const bb = await btn.boundingBox();
  await page.mouse.click(bb.x + bb.width / 2, bb.y + bb.height / 2);
  await page.waitForTimeout(300);
  console.log('after click: btn text', await page.locator('[data-testid="lock-q1"]').textContent());
  console.log('sel', JSON.stringify(await g('return grid.getSelection()')), 'active', JSON.stringify(await g('return grid.getActiveCell()')));
  console.log('closed', JSON.stringify((await g('return grid.getState()')).closedColumnGroups));
  console.log('activeElement', await page.evaluate(() => document.activeElement?.outerHTML.slice(0, 120)));
  console.log('log:', await page.locator('[data-testid="log"]').textContent());
  // press and drag from the button across to Q2
  const bb2 = await page.locator('[data-testid="lock-q1"]').boundingBox();
  await page.mouse.move(bb2.x + 5, bb2.y + 5);
  await page.mouse.down();
  for (let i = 1; i <= 5; i++) { await page.mouse.move(bb2.x + 5 + i * 80, bb2.y + 5); await page.waitForTimeout(30); }
  await page.mouse.up();
  await page.waitForTimeout(200);
  console.log('after drag from btn: sel', JSON.stringify(await g('return grid.getSelection()')));
  console.log('btn text', await page.locator('[data-testid="lock-q1"]').textContent());
  // keyboard: focus button and press Space/Enter
  await page.locator('[data-testid="lock-q1"]').focus();
  await page.keyboard.press('Enter');
  await page.waitForTimeout(200);
  console.log('after Enter on focused btn: text', await page.locator('[data-testid="lock-q1"]').textContent(), 'sel', JSON.stringify(await g('return grid.getSelection()')), 'active', JSON.stringify(await g('return grid.getActiveCell()')));
  await page.keyboard.press('Space');
  await page.waitForTimeout(200);
  console.log('after Space: text', await page.locator('[data-testid="lock-q1"]').textContent(), 'activeEl', await page.evaluate(() => document.activeElement?.tagName + ' ' + document.activeElement?.textContent));
  // now click the group title "Q1" area (not on button) → should select group columns
  const q1 = await page.locator('.ssg-col-group-cell[data-ssg-col-group="q1"]').boundingBox();
  await page.mouse.click(q1.x + 200, q1.y + q1.height / 2);
  await page.waitForTimeout(200);
  console.log('after click empty part of Q1: sel', JSON.stringify(await g('return grid.getSelection()')));
  // click on the badge (span, not interactive) → should select
  await page.mouse.click(400, 290);
  const badge = await page.locator('.ssg-col-group-cell[data-ssg-col-group="q1"] [data-ssg-tooltip="Actuals still coming in"], .ssg-col-group-cell[data-ssg-col-group="q1"] [data-ssg-tooltip="Actuals are final"]').first().boundingBox();
  await page.mouse.click(badge.x + 5, badge.y + 5);
  await page.waitForTimeout(200);
  console.log('after click badge: sel', JSON.stringify(await g('return grid.getSelection()')));
  // editability after unlock: Q1 Actual of first data row
  await page.keyboard.press('Escape');
  console.log(logs.filter((l) => !l.includes('[vite]') && !l.includes('DevTools')).join('\n'));
  await browser.close();
})();
