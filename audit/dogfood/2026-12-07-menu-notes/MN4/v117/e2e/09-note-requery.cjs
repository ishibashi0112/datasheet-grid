const { open, cellCenter, waitLoaded, menuItems } = require('./lib.cjs');
const noteAt = (page, rowKey, col) => page.evaluate(([r, c]) => window.__app.getNotes().find((n) => String(n.rowKey) === r && n.columnKey === c)?.text ?? null, [String(rowKey), col]);
const lastChange = (page) => page.evaluate(() => window.__app.noteChangeLog.at(-1)?.change ?? null);
const dialog = (page) => page.evaluate(() => { const d = document.querySelector('[role="dialog"]'); return d ? { label: d.getAttribute('aria-label'), text: d.querySelector('textarea')?.value, top: Math.round(d.getBoundingClientRect().top), left: Math.round(d.getBoundingClientRect().left) } : null; });
const setDelay = (page, ms) => page.evaluate((ms) => { window.__app.serverControls.minDelay = ms; window.__app.serverControls.maxDelay = ms; }, ms);
(async () => {
  const mode = process.argv[2] || 'keep';
  const trigger = process.argv[3] || 'sort';
  const { browser, page, logs } = await open();
  if (mode === 'skeleton') await page.selectOption('[data-testid="refetch"]', 'skeleton');
  await waitLoaded(page);
  await page.waitForTimeout(800);
  await setDelay(page, 1500);
  // 行 7 の顧客名でメモを開いて打つ
  const c = await cellCenter(page, 7, 'name');
  await page.mouse.click(c.x, c.y);
  await page.keyboard.press('Shift+F2');
  await page.waitForSelector('[role="dialog"] textarea');
  await page.keyboard.type('row7 note');
  console.log(mode, trigger, 'open:', JSON.stringify(await dialog(page)));
  // ほかの所から条件が変わる(AI の道具 / タイマー / 別の部品)
  if (trigger === 'sort') await page.evaluate(() => window.__app.gridRef.current.applyState({ sort: [{ columnKey: 'kana', direction: 'desc' }] }));
  if (trigger === 'refresh') await page.evaluate(() => window.__app.gridRef.current.refreshServerSide());
  if (trigger === 'agent') await page.evaluate(() => window.__app.agentTools.execute('customers_set_view', { mode: 'replace', filters: [{ column: 'region', op: 'in', value: null, values: ['九州'], to: null }], sort: null, search: null, hide: null, show: null }));
  await page.waitForTimeout(200);
  console.log('  条件が変わった直後:', JSON.stringify(await dialog(page)), 'counts', JSON.stringify(await page.evaluate(() => window.__app.gridRef.current.getRowCounts())), 'focus', await page.evaluate(() => document.activeElement?.tagName));
  await page.waitForTimeout(2500);
  await waitLoaded(page);
  const view6 = await page.evaluate(() => window.__app.gridRef.current.getRowKey(6));
  console.log('  行が届いた後:', JSON.stringify(await dialog(page)), ' view row 6 is now key', view6);
  await page.screenshot({ path: `/tmp/dogfood-mn/MN4/shots/09-${mode}-${trigger}.png` });
  if (await dialog(page)) {
    await page.keyboard.type(' more');
    await page.keyboard.press('Control+Enter');
    await page.waitForTimeout(300);
  }
  console.log('  last change:', JSON.stringify(await lastChange(page)));
  console.log('  note on 7:', await noteAt(page, 7, 'name'), ' note on', view6, ':', await noteAt(page, view6, 'name'));
  console.log(logs.join('\n'));
  await browser.close();
})();
