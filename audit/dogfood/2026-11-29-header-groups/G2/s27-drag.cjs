const { open } = require('./lib.cjs');
(async () => {
  const { browser, page, logs, shot } = await open();
  const g = (fn) => page.evaluate((fn) => new Function('grid', fn)(window.__grid), fn);
  const order = async () => (await g('return grid.getState().columns')).map((c) => c.key).join(',');
  const dragFrom = async (sx, sy, tx, ty, name) => {
    await page.mouse.move(sx, sy); await page.mouse.down();
    for (let i = 1; i <= 12; i++) { await page.mouse.move(sx + (tx - sx) * i / 12, sy + (ty - sy) * i / 12); await page.waitForTimeout(40); }
    await page.waitForTimeout(150);
    const ind = await page.evaluate(() => [...document.querySelectorAll('.ssg-col-drop-indicator')].map((e) => { const r = e.getBoundingClientRect(); return `x=${Math.round(r.x)} y=${Math.round(r.y)} h=${Math.round(r.height)} vis=${getComputedStyle(e).display}/${getComputedStyle(e).opacity}`; }).join(' ; '));
    await shot(name);
    await page.mouse.up(); await page.waitForTimeout(400);
    return ind;
  };
  // 1. drag Q4 group grip to before Q3
  const q4 = await page.locator('.ssg-col-group-cell[data-ssg-col-group="q4"]').boundingBox();
  // q4 is at x=1429.. (offscreen). scroll right first
  await page.mouse.move(800, 450); await page.mouse.wheel(500, 0); await page.waitForTimeout(300);
  const q4b = await page.locator('.ssg-col-group-cell[data-ssg-col-group="q4"]').boundingBox();
  const q3b = await page.locator('.ssg-col-group-cell[data-ssg-col-group="q3"]').boundingBox();
  await page.mouse.move(q4b.x + 100, q4b.y + 15); await page.waitForTimeout(200);
  const grip = await page.locator('.ssg-col-group-cell[data-ssg-col-group="q4"] .ssg-col-group-grip').boundingBox();
  console.log('q3', JSON.stringify(q3b), 'q4', JSON.stringify(q4b), 'grip', JSON.stringify(grip));
  let ind = await dragFrom(grip.x + 6, grip.y + 10, Math.max(q3b.x + 20, 340), grip.y + 10, '27-q4-grip-before-q3');
  console.log('Q4 → before Q3: indicator', ind, '\n  order', await order());
  // 2. drag Q3 (now after Q4) grip into H1 (left) – should clamp to H2 start
  await page.mouse.move(800, 450); await page.mouse.wheel(-2000, 0); await page.waitForTimeout(300);
  const q3c = await page.locator('.ssg-col-group-cell[data-ssg-col-group="q3"]').boundingBox();
  await page.mouse.move(Math.min(q3c.x + 100, 1300), q3c.y + 15); await page.waitForTimeout(200);
  const g3 = await page.locator('.ssg-col-group-cell[data-ssg-col-group="q3"] .ssg-col-group-grip').boundingBox();
  console.log('q3 grip', JSON.stringify(g3));
  if (g3) {
    ind = await dragFrom(g3.x + 6, g3.y + 10, 600, g3.y + 10, '27-q3-grip-into-h1');
    console.log('Q3 → into H1: indicator', ind, '\n  order', await order());
  }
  // 3. drag Notes header into FY group middle
  await page.mouse.move(800, 450); await page.mouse.wheel(3000, 0); await page.waitForTimeout(300);
  const notes = page.locator('.ssg-header-row [role="columnheader"]', { hasText: 'Notes' });
  const nb = await notes.boundingBox();
  await page.mouse.move(nb.x + nb.width / 2, nb.y + nb.height / 2); await page.waitForTimeout(200);
  const ngrip = await notes.locator('.ssg-header-grip').boundingBox();
  const fyAct = await page.locator('.ssg-header-row [role="columnheader"]', { hasText: 'Actual' }).last().boundingBox();
  ind = await dragFrom(ngrip.x + 6, ngrip.y + 10, fyAct.x + fyAct.width / 2, ngrip.y + 10, '27-notes-into-fy');
  console.log('Notes → middle of FY: indicator', ind, 'FY actual x', Math.round(fyAct.x), '\n  order', await order());
  console.log(logs.filter((l) => !l.includes('[vite]') && !l.includes('DevTools')).join('\n'));
  await browser.close();
})();
