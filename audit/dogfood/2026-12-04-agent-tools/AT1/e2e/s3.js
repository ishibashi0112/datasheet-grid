const fs = require('fs');
const { open, ask, toolsSince } = require('./lib');
const show = (r) => {
  console.log('REPLY:', r.reply, r.dialog ? '(dialog)' : '');
  for (const t of r.tools) console.log('TOOL', t.name, JSON.stringify(t.input).slice(0, 300), '\n  =>', JSON.stringify(t.output).slice(0, 1200));
};
async function waitReply(page, start) {
  for (let i = 0; i < 100; i++) {
    await page.waitForTimeout(200);
    const tools = await toolsSince(page, start);
    const done = await page.evaluate(() => {
      const btn = document.querySelector('button[type="submit"]');
      const msgs = document.querySelectorAll('[data-role="assistant"]');
      const lastChild = msgs[msgs.length - 1]?.lastElementChild;
      return !btn.disabled && lastChild?.tagName === 'P';
    });
    if (done) {
      const reply = await page.evaluate(() => { const m = document.querySelectorAll('[data-role="assistant"]'); const ps = m[m.length - 1].querySelectorAll('p'); return ps[ps.length - 1].textContent; });
      return { reply, tools };
    }
  }
  return { reply: null, tools: await toolsSince(page, start) };
}
(async () => {
  const { browser, page, logs } = await open();
  const start = await page.evaluate(() => (window.__log || []).length);
  const r = await ask(page, '在庫 0 の品を発注済みに');
  show(r);
  if (!r.dialog) { console.log('NO DIALOG'); }
  const summary = await page.getByTestId('confirm-summary').textContent();
  console.log('CONFIRM SUMMARY:', summary);
  await page.screenshot({ path: '../shots/s3-confirm.png' });
  const before = await page.evaluate(() => window.__log.filter((e) => e.kind === 'rowsChange').length);
  await page.getByRole('button', { name: '書く' }).click();
  const r2 = await waitReply(page, start);
  show({ reply: r2.reply, tools: r2.tools.slice(-1) });
  const after = await page.evaluate(() => window.__log.filter((e) => e.kind === 'rowsChange').length);
  console.log('onRowsChange calls during write:', after - before);
  const ch = await page.evaluate(() => { const c = window.__grid.getChanges(); return { rowCount: c.rowCount, cellCount: c.cellCount, sample: c.rows.slice(0, 2).map((r) => ({ rowKey: r.rowKey, columnKeys: r.columnKeys, status: r.row.status, orig: r.original.status })) }; });
  console.log('CHANGES', JSON.stringify(ch));
  console.log('UNSAVED LABEL', await page.getByTestId('unsaved').textContent());
  await page.waitForTimeout(500);
  await page.screenshot({ path: '../shots/s3-written.png' });
  const marks = await page.locator('.ssg-body-cell--unsaved').count();
  console.log('visible unsaved cells:', marks);
  // 人が Ctrl+Z 1 回で戻す(表をクリックしてから)
  await page.locator('.ssg-body-cell').nth(3).click();
  await page.keyboard.press('Control+z');
  await page.waitForTimeout(500);
  const ch2 = await page.evaluate(() => { const c = window.__grid.getChanges(); return { rowCount: c.rowCount, cellCount: c.cellCount }; });
  console.log('AFTER CTRL+Z CHANGES', JSON.stringify(ch2), await page.getByTestId('unsaved').textContent());
  await page.screenshot({ path: '../shots/s3-undone.png' });
  // もう一度頼み、今度は断る
  const start2 = await page.evaluate(() => (window.__log || []).length);
  const r3 = await ask(page, '在庫 0 の品を発注済みに');
  console.log('dialog again?', r3.dialog);
  await page.getByRole('button', { name: 'やめる' }).click();
  const r4 = await waitReply(page, start2);
  show({ reply: r4.reply, tools: r4.tools.slice(-1) });
  const ch3 = await page.evaluate(() => { const c = window.__grid.getChanges(); return { rowCount: c.rowCount, cellCount: c.cellCount }; });
  console.log('AFTER DECLINE CHANGES', JSON.stringify(ch3));
  // 3 回目: 書いてから保存
  const start3 = await page.evaluate(() => (window.__log || []).length);
  await ask(page, '在庫 0 の品を発注済みに');
  await page.getByRole('button', { name: '書く' }).click();
  await waitReply(page, start3);
  await page.getByRole('button', { name: '保存' }).click();
  await page.waitForTimeout(1200);
  console.log('SAVE MSG', await page.getByTestId('save-message').textContent(), await page.getByTestId('unsaved').textContent());
  const saved = await (await page.request.get('http://localhost:3681/api/save')).json();
  const lastSaved = saved[saved.length - 1];
  console.log('SERVER GOT', lastSaved.length, 'rows; sample', JSON.stringify(lastSaved.slice(0, 3)));
  fs.writeFileSync('../s3-saved.json', JSON.stringify(lastSaved, null, 1));
  console.log(logs.join('\n'));
  await browser.close();
})();
