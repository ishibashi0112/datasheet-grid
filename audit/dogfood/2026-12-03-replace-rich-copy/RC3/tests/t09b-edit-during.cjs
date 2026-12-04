// すべて置換の途中で、当たりの無いセルを直す(1 つだけ)
const L = require('./lib.cjs');
const url = process.argv[2] ?? 'http://localhost:5663/';
const throttle = Number(process.argv[3] ?? 4);
const withFirst = process.argv[4] === 'two';
(async () => {
  const { browser, page, logs } = await L.open(url);
  const cdp = await page.context().newCDPSession(page);
  await L.openReplace(page, '(株)', '株式会社', '[data-row-key="1"] [data-ssg-col-key="name"]');
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: throttle });
  await page.evaluate(() => { window.__rc3.rowsChangeLog.length = 0; window.__raT0 = performance.now(); });
  await page.locator('.ssg-find-bar button', { hasText: 'すべて置換' }).click();
  const st = async (label) => console.log(label, JSON.stringify(await page.evaluate(() => ({ t: Math.round(performance.now() - window.__raT0), msg: document.querySelector('.ssg-find-bar-message')?.textContent, editor: !!document.querySelector('.ssg-cell-editor, .ssg-editor, [data-ssg-editor]'), active: document.activeElement?.className?.toString().slice(0, 40), log: window.__rc3.rowsChangeLog.length, r7: window.__rc3.rows()[6].name }))));
  if (withFirst) {
    const cell = page.locator('[data-row-key="5"] [data-ssg-col-key="maker"]').first();
    await cell.dblclick(); await page.keyboard.press('Control+a'); await page.keyboard.type('Manual(株)X'); await page.keyboard.press('Enter');
    await st('after edit 1');
  }
  const c2 = page.locator('[data-row-key="7"] [data-ssg-col-key="name"]').first();
  await c2.click(); await st('clicked r7');
  await page.keyboard.type('EDITED-r7'); await st('typed');
  await page.keyboard.press('Enter'); await st('enter');
  for (let i = 0; i < 6; i++) { await page.waitForTimeout(1500); await st('wait'); }
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 });
  await page.waitForTimeout(500);
  await st('final');
  const ch = await page.evaluate(() => { const c = window.__rc3.handle().getChanges(); return c.rows.filter((r) => r.rowKey === 7 || r.rowKey === 5).map((r) => [r.rowKey, r.columnKeys, r.row.name, r.row.maker]); });
  console.log('changes for 5/7', JSON.stringify(ch));
  await L.shot(page, '09b-edit-during');
  console.log(logs.filter((l) => !/vite|DevTools/.test(l)).join('\n'));
  await browser.close();
})();
