const { open, shot, BASE, interesting, clickCell, state } = require('./helpers.cjs');
const log = (...a) => console.log(...a);
async function changes(page) {
  // diff from app: rows vs original snapshot via save button label + fetch app state
  return page.evaluate(() => document.querySelector('[data-testid="save"]').textContent);
}
async function rowVals(page, keys) {
  return page.evaluate((keys) => {
    const g = window.__grid;
    const d = g.getExportData({ scope: 'view' });
    return d;
  }, keys);
}
(async () => {
  const { browser, page, logs } = await open();
  await page.request.delete(BASE + '/api/debug');
  await page.goto(BASE + '/?page=2');
  await page.waitForSelector('.ssg-pager');
  await page.waitForTimeout(1500);
  log('init', JSON.stringify(await state(page)));

  // 1) edit qty of SKU-00060 (page 2)
  await clickCell(page, 'SKU-00060', 'qty');
  await page.keyboard.type('777');
  await page.keyboard.press('Enter');
  await page.waitForTimeout(200);
  log('after edit', await changes(page), JSON.stringify(await state(page)));

  // 2) copy qty of 3 rows on page 2 (SKU-00051..53) and paste at SKU-00099 (2nd last row of page 2)
  await page.evaluate(() => window.__grid.scrollToRow(50));
  await page.waitForTimeout(200);
  await clickCell(page, 'SKU-00051', 'qty');
  await clickCell(page, 'SKU-00053', 'qty', { modifiers: ['Shift'] });
  await page.keyboard.press('Control+c');
  await page.waitForTimeout(200);
  const clip = await page.evaluate(() => navigator.clipboard.readText());
  log('clipboard', JSON.stringify(clip));
  await page.evaluate(() => window.__grid.scrollToRow(98));
  await page.waitForTimeout(300);
  await clickCell(page, 'SKU-00099', 'qty');
  await page.keyboard.press('Control+v');
  await page.waitForTimeout(300);
  log('after paste', await changes(page), JSON.stringify(await state(page)));

  // 3) Delete on 2 cells of name at SKU-00090..91
  await page.evaluate(() => window.__grid.scrollToRow(89));
  await page.waitForTimeout(200);
  await clickCell(page, 'SKU-00090', 'unitPrice');
  await clickCell(page, 'SKU-00091', 'unitPrice', { modifiers: ['Shift'] });
  await page.keyboard.press('Delete');
  await page.waitForTimeout(200);
  log('after delete', await changes(page));

  // read current diff via a custom evaluate of the app's rows using getExportData
  const dump = await page.evaluate(() => {
    const d = window.__grid.getExportData({ scope: 'view', includeRowKeys: true });
    const out = {};
    const keys = ['SKU-00060', 'SKU-00099', 'SKU-00100', 'SKU-00101', 'SKU-00102', 'SKU-00090', 'SKU-00091', 'SKU-00051'];
    d.rowKeys.forEach((k, i) => { if (keys.includes(k)) out[k] = d.rows[i]; });
    return { header: d.header ?? d.columns?.map((c) => c.key), out };
  });
  log('dump', JSON.stringify(dump));

  // 4) go to page 1 and undo x3 -> should switch back to page 2
  await page.getByRole('button', { name: 'Page 1', exact: true }).click();
  await page.waitForTimeout(300);
  await clickCell(page, 'SKU-00005', 'name');
  await page.keyboard.press('Control+z');
  await page.waitForTimeout(300);
  log('undo1', await changes(page), JSON.stringify(await state(page)));
  await page.keyboard.press('Control+z');
  await page.waitForTimeout(300);
  log('undo2', await changes(page), JSON.stringify(await state(page)));
  await page.keyboard.press('Control+y');
  await page.waitForTimeout(300);
  log('redo', await changes(page), JSON.stringify(await state(page)));

  // 5) save with success
  await page.evaluate(() => { window.__simFail = '0'; });
  await page.getByTestId('save').click();
  await page.waitForTimeout(2500);
  const saves = await page.evaluate(() => window.__log.saves);
  log('saves', JSON.stringify(saves));
  log('server log', JSON.stringify((await (await page.request.get(BASE + '/api/debug')).json()).saves.map((s) => s.changes)));
  log('after save state', await changes(page), JSON.stringify(await state(page)));
  await shot(page, 'after-save.png');
  log('--- console ---');
  log(interesting(logs).join('\n'));
  await browser.close();
})();
