const { open, shot, BASE, interesting, clickCell, state } = require('./helpers.cjs');
const log = (...a) => console.log(...a);
const val = (page, key, col) => page.evaluate(({ key, col }) => {
  const d = window.__grid.getExportData({ scope: 'view', includeRowKeys: true });
  const ci = ['id', 'name', 'warehouse', 'qty', 'unitPrice', 'updatedAt'].indexOf(col);
  const i = d.rowKeys.indexOf(key);
  return i < 0 ? '(no row)' : d.rows[i][ci].value;
}, { key, col });
const editorOpen = (page) => page.evaluate(() => { const a = document.activeElement; return a && a.closest('.ssg-root') && (a.tagName === 'INPUT' || a.tagName === 'TEXTAREA') ? a.value : null; });
(async () => {
  const { browser, page, logs } = await open();
  await page.request.delete(BASE + '/api/debug');
  await page.goto(BASE + '/?page=2');
  await page.waitForTimeout(1500);
  await page.evaluate(() => { window.__simFail = '0'; window.__simDelay = 1500; });

  // (b) editing on page 2, then click Next page with editor open
  await clickCell(page, 'SKU-00055', 'name');
  await page.keyboard.press('Enter');
  await page.keyboard.press('Control+a');
  await page.keyboard.type('ボルト再入荷');
  log('editor value', await editorOpen(page));
  await page.getByRole('button', { name: 'Next page' }).click();
  await page.waitForTimeout(400);
  log('(b) SKU-00055 name =', await val(page, 'SKU-00055', 'name'), '| SKU-00101 name =', await val(page, 'SKU-00101', 'name'), JSON.stringify((await state(page)).pageInfo), await page.getByTestId('save').textContent());

  // (b2) editing, then rows-per-page select change
  await clickCell(page, 'SKU-00110', 'qty');
  await page.keyboard.type('321');
  log('editor value 2', await editorOpen(page));
  await page.getByLabel('Rows per page').selectOption('20');
  await page.waitForTimeout(400);
  log('(b2) SKU-00110 qty =', await val(page, 'SKU-00110', 'qty'), JSON.stringify((await state(page)).pageInfo), await page.getByTestId('save').textContent());

  // (a) editor open when loading starts (programmatic click on Reload -> no blur)
  await clickCell(page, 'SKU-00105', 'name');
  await page.keyboard.type('Half typed');
  log('editor value 3', await editorOpen(page));
  await page.evaluate(() => document.querySelector('[data-testid="reload"]').click());
  await page.waitForTimeout(300);
  log('(a) during loading: editor', await editorOpen(page), '| name =', await val(page, 'SKU-00105', 'name'));
  await page.keyboard.type('X');
  await page.keyboard.press('Enter');
  await page.waitForTimeout(200);
  log('(a) after Enter during loading: editor', await editorOpen(page), '| name =', await val(page, 'SKU-00105', 'name'), '| save', await page.getByTestId('save').textContent());
  // (c) type while loading on another cell
  await clickCell(page, 'SKU-00106', 'qty');
  await page.keyboard.type('9');
  await page.waitForTimeout(100);
  log('(c) editor while loading', await editorOpen(page));
  await page.waitForTimeout(2000);
  log('(c) after load: editor', await editorOpen(page), '| SKU-00106 qty', await val(page, 'SKU-00106', 'qty'), '| SKU-00105 name', await val(page, 'SKU-00105', 'name'), JSON.stringify((await state(page)).pageInfo));
  log('rowsChanges', await page.evaluate(() => window.__log.rowsChanges));
  await shot(page, 'combo-after.png');
  log(interesting(logs).join('\n'));
  await browser.close();
})();
