const { open } = require('./lib.cjs');
(async () => {
  const { browser, page, logs, shot } = await open();
  const g = (fn) => page.evaluate((fn) => new Function('grid', fn)(window.__grid), fn);
  const owner = page.locator('.ssg-header-row [role="columnheader"]', { hasText: 'Owner' });
  const ob = await owner.boundingBox();
  await page.mouse.move(ob.x + ob.width / 2, ob.y + ob.height / 2); await page.waitForTimeout(150);
  await owner.locator('button').last().click(); await page.waitForTimeout(300);
  await page.locator('.ssg-menu-panel').getByText('Choose columns').click(); await page.waitForTimeout(500);
  const P = '[role="dialog"]';
  const order = async () => (await g('return grid.getState().columns')).map((c) => c.key).join(',');
  const handle = (grp, label) => page.locator(`${P} [data-chooser-group="${grp}"] > .ssg-chooser-group-items > [data-chooser-row]`, { hasText: label }).locator('.ssg-chooser-handle');
  const row = (grp, label) => page.locator(`${P} [data-chooser-group="${grp}"] > .ssg-chooser-group-items > [data-chooser-row]`, { hasText: label });
  const drag = async (from, toBox, dy = 0, snap) => {
    const fb = await from.boundingBox();
    await page.mouse.move(fb.x + fb.width / 2, fb.y + fb.height / 2);
    await page.mouse.down();
    const tx = toBox.x + 30, ty = toBox.y + dy;
    for (let i = 1; i <= 8; i++) { await page.mouse.move(fb.x + (tx - fb.x) * i / 8, fb.y + fb.height / 2 + (ty - fb.y - fb.height / 2) * i / 8); await page.waitForTimeout(40); }
    if (snap) await shot(snap);
    await page.mouse.up();
    await page.waitForTimeout(300);
  };
  console.log('0', await order());
  // q1Var above q1Budget
  await row('q1', 'Variance').scrollIntoViewIfNeeded();
  await drag(handle('q1', 'Variance'), await row('q1', 'Budget').boundingBox(), 2, '13-drag-within-q1');
  console.log('1 q1Var→top of Q1:', await order());
  // q1Budget into Q2 (middle of Q2 Actual)
  await row('q2', 'Actual').scrollIntoViewIfNeeded();
  const q2a = await row('q2', 'Actual').boundingBox();
  await drag(handle('q1', 'Budget'), q2a, q2a.height / 2, '13-drag-out-of-q1');
  console.log('2 q1Budget→Q2:', await order());
  // drag Owner (ungrouped) into Q1
  await row('q1', 'Actual').scrollIntoViewIfNeeded();
  const ownerRow = page.locator(`${P} [data-chooser-section="center"] > [data-chooser-row]`, { hasText: 'Owner' });
  await ownerRow.scrollIntoViewIfNeeded();
  const q1a = await row('q1', 'Actual').boundingBox();
  await drag(ownerRow.locator('.ssg-chooser-handle'), q1a, q1a.height / 2, '13-drag-owner-into-q1');
  console.log('3 Owner→Q1:', await order());
  // drag Notes (ungrouped, last) between Q2 and H2? -> to the top of the H2 heading
  const notesRow = page.locator(`${P} [data-chooser-section="center"] > [data-chooser-row]`, { hasText: 'Notes' });
  await notesRow.scrollIntoViewIfNeeded();
  const h2h = page.locator(`${P} [data-chooser-group="h2"] > .ssg-chooser-group-heading`);
  await h2h.scrollIntoViewIfNeeded();
  await notesRow.scrollIntoViewIfNeeded();
  const nb = await notesRow.boundingBox();
  const hb = await h2h.boundingBox();
  console.log('notes box', JSON.stringify(nb), 'h2 heading', JSON.stringify(hb));
  await drag(notesRow.locator('.ssg-chooser-handle'), hb, 2, '13-drag-notes-before-h2');
  console.log('4 Notes→before H2:', await order());
  console.log(logs.filter((l) => !l.includes('[vite]') && !l.includes('DevTools')).join('\n'));
  await browser.close();
})();
