const { open } = require('./lib.cjs');
const { jpScan } = require('./jpscan.cjs');
const { clickCell } = require('./cell.cjs');
(async () => {
  const { browser, page, logs, shot } = await open();
  const g = (fn) => page.evaluate((fn) => new Function('grid', fn)(window.__grid), fn);
  // jp scan during group grip drag
  const q2 = await page.locator('.ssg-col-group-cell[data-ssg-col-group="q2"]').boundingBox();
  await page.mouse.move(q2.x + 200, q2.y + 15); await page.waitForTimeout(200);
  const grip = await page.locator('.ssg-col-group-cell[data-ssg-col-group="q2"] .ssg-col-group-grip').boundingBox();
  await page.mouse.move(grip.x + 6, grip.y + 10); await page.mouse.down();
  for (let i = 1; i <= 6; i++) { await page.mouse.move(grip.x + 6 - i * 30, grip.y + 10); await page.waitForTimeout(40); }
  await jpScan(page, 'during group drag');
  await page.keyboard.press('Escape'); await page.mouse.up(); await page.waitForTimeout(300);
  console.log('order after Esc', (await g('return grid.getState().columns')).map((c) => c.key).slice(3, 9).join(','));
  // keyboard nav with Q2 collapsed (keep q2Actual)
  await g("grid.setColumnGroupOpen('q2', false)"); await page.waitForTimeout(300);
  await clickCell(page, 1, 'q1Var');
  const ac = async () => { const a = await g('return grid.getActiveCell()'); const d = await g('return grid.getExportData()'); return `${a.row}/${a.col}=${d.columns[a.col]?.key}`; };
  await page.keyboard.press('ArrowRight'); console.log('Right from q1Var →', await ac());
  await page.keyboard.press('ArrowRight'); console.log('Right →', await ac());
  await page.keyboard.press('ArrowLeft'); await page.keyboard.press('ArrowLeft'); console.log('Left×2 →', await ac());
  await page.keyboard.press('Tab'); await page.keyboard.press('Tab'); console.log('Tab×2 →', await ac());
  await page.keyboard.press('Control+ArrowRight'); console.log('Ctrl+Right →', await ac());
  await page.keyboard.press('Home'); console.log('Home →', await ac());
  await page.keyboard.press('End'); console.log('End →', await ac());
  // collapse group containing active cell
  await page.keyboard.press('Home');
  await clickCell(page, 1, 'q3Budget');
  console.log('active before collapsing Q3', await ac());
  await g("grid.setColumnGroupOpen('q3', false)"); await page.waitForTimeout(300);
  console.log('active after collapsing Q3 (keep q3Actual)', await ac(), JSON.stringify(await g('return grid.getSelection()')));
  console.log(logs.filter((l) => !l.includes('[vite]') && !l.includes('DevTools')).join('\n'));
  await browser.close();
})();
