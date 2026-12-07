// 欄から編集へ・絞り込み中の編集で行が外れる・元に戻す(signal / store)
const { open, counts, filters, filterInput, activeCell } = require('./lib.cjs');
(async () => {
  const q = process.argv[2] || '';
  const { browser, page, logs } = await open(q);
  const out = [];
  const st = async (label) => out.push(`${label}: shown=${(await counts(page)).shown} active=${JSON.stringify(await activeCell(page))} changes=${await page.evaluate(() => window.__grid.getChanges().cellCount)} rowsChange=${await page.evaluate(() => window.__rowsChangeCount)} focus=${await page.evaluate(() => document.activeElement?.className.split(' ')[0])}`);
  await (await filterInput(page, 'staff')).click();
  await page.keyboard.type('佐藤');
  await page.keyboard.press('Enter');
  await page.waitForTimeout(200);
  await st('担当 佐藤');
  const firstKey = await page.evaluate(() => window.__grid.getRowKey(0));
  await page.keyboard.press('ArrowDown');
  await page.waitForTimeout(150);
  await st('↓ で表へ');
  // 打ち始めで編集
  await page.keyboard.type('鈴木 花子');
  await page.waitForTimeout(100);
  const editorVisible = await page.evaluate(() => { const a = document.activeElement; return `${a?.tagName}.${a?.className} val=${a?.value}`; });
  out.push('編集中のフォーカス: ' + editorVisible);
  await page.keyboard.press('Enter');
  await page.waitForTimeout(400);
  await st('Enter で確定(行は外れる)');
  const row = await page.evaluate((k) => { const r = window.__grid.getExportData ? null : null; return k; }, firstKey);
  out.push('外れた行のキー=' + firstKey + ' 今の 1 行目=' + await page.evaluate(() => window.__grid.getRowKey(0)));
  // 元に戻す
  await page.keyboard.press('Control+z');
  await page.waitForTimeout(400);
  await st('Ctrl+Z');
  out.push('今の 1 行目=' + await page.evaluate(() => window.__grid.getRowKey(0)));
  await page.keyboard.press('Control+y');
  await page.waitForTimeout(400);
  await st('Ctrl+Y');
  // 編集中に欄を押す
  await page.keyboard.press('Control+Home');
  await page.keyboard.press('ArrowRight'); await page.keyboard.press('ArrowRight'); await page.keyboard.press('ArrowRight'); await page.keyboard.press('ArrowRight');
  await page.waitForTimeout(100);
  await st('Ctrl+Home → 件数');
  await page.keyboard.type('99');
  await page.waitForTimeout(100);
  await (await filterInput(page, 'content')).click();
  await page.waitForTimeout(400);
  await st('編集中(件数 99)に 内容の欄を押す');
  out.push('focus aria=' + await page.evaluate(() => document.activeElement?.getAttribute('aria-label')) + ' row0 count=' + await page.evaluate(() => { const d = window.__grid.getExportData({ rows: { start: 0, count: 1 } }); return JSON.stringify(d.rows?.[0] ?? d); }));
  await page.keyboard.type('冷蔵');
  await page.waitForTimeout(500);
  await st('内容 冷蔵');
  // 保存
  await page.getByRole('button', { name: '変更を保存' }).click();
  await page.waitForTimeout(1200);
  out.push('保存: ' + await page.locator('#message').textContent());
  await st('保存後');
  console.log(out.join('\n'));
  console.log(logs.filter((l) => !l.includes('[vite]')).map((l) => l.split('\n')[0].slice(0, 260)).join('\n'));
  await browser.close();
})();
