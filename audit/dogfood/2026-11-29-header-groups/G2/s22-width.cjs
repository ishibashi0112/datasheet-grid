const { open } = require('./lib.cjs');
(async () => {
  const { browser, page, logs, shot } = await open();
  const g = (fn) => page.evaluate((fn) => new Function('grid', fn)(window.__grid), fn);
  const widths = () => page.evaluate(() => [...document.querySelectorAll('.ssg-col-group-cell [data-width]')].map((e) => `${e.closest('[data-ssg-col-group]').dataset.ssgColGroup}:${e.dataset.width}/${Math.round(e.closest('[data-ssg-col-group]').getBoundingClientRect().width)}`).join(' '));
  console.log('initial', await widths());
  await g("grid.setColumnGroupOpen('q1', false)"); await page.waitForTimeout(300);
  console.log('q1 closed', await widths());
  await shot('22-q1-closed-compact');
  await g("grid.setColumnGroupOpen('q1', true)"); await page.waitForTimeout(300);
  // resize Q2 group by dragging its right edge
  const q2 = await page.locator('.ssg-col-group-cell[data-ssg-col-group="q2"]').boundingBox();
  const rz = await page.locator('.ssg-col-group-cell[data-ssg-col-group="q2"] .ssg-header-resize').boundingBox();
  console.log('q2', JSON.stringify(q2), 'resize handle', JSON.stringify(rz));
  const colW = async () => (await g('return grid.getState().columnWidths'));
  const sx = rz.x + rz.width / 2, sy = rz.y + rz.height / 2;
  await page.mouse.move(sx, sy); await page.mouse.down();
  for (let i = 1; i <= 6; i++) { await page.mouse.move(sx - i * 25, sy); await page.waitForTimeout(40); }
  await page.mouse.up(); await page.waitForTimeout(300);
  console.log('after shrinking Q2 by 150px', JSON.stringify(await colW()), await widths());
  await shot('22-q2-shrunk');
  // double click the Q2 group's right edge
  const rz2 = await page.locator('.ssg-col-group-cell[data-ssg-col-group="q2"] .ssg-header-resize').boundingBox();
  await page.mouse.dblclick(rz2.x + rz2.width / 2, rz2.y + rz2.height / 2); await page.waitForTimeout(500);
  console.log('after dblclick Q2 edge', JSON.stringify(await colW()), await widths());
  // find in hidden column
  await g("grid.setColumnGroupOpen('q1', false)"); await page.waitForTimeout(300);
  await page.mouse.click(600, 330);
  await page.keyboard.press('Control+f'); await page.waitForTimeout(200);
  await page.keyboard.type('332,100'); await page.waitForTimeout(700);
  console.log('find "332,100" with Q1 closed:', await page.locator('.ssg-find-bar').textContent(), 'marks', await page.locator('mark.ssg-find-mark').count());
  await page.keyboard.press('Escape');
  console.log(logs.filter((l) => !l.includes('[vite]') && !l.includes('DevTools')).join('\n'));
  await browser.close();
})();
