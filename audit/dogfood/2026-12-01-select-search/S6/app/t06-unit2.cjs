const { open, shot, cellLocator, ime, rowOf, editorState } = require('./lib.cjs');
const url = process.argv[2] ?? 'http://localhost:5616/';
(async () => {
  const { browser, page, logs } = await open(url);
  // unit が 個 以外の行を探す
  const ids = await page.evaluate(() => window.__rows.filter(r => r.unit !== '個' && r.product === 'PRD-01A').map(r => r.id));
  console.log('rows', ids.slice(0, 12).join(','));
  const res = [];
  let i = 0;
  async function unitCase(name, fn) {
    const id = ids[i++];
    await (await cellLocator(page, id, 'unit')).click();
    await page.waitForTimeout(150);
    const before = (await rowOf(page, id)).unit;
    const mid = await fn(id);
    await page.waitForTimeout(250);
    res.push({ id, name, before, after: (await rowOf(page, id)).unit, mid });
  }
  await unitCase('pcs + 外の入力欄をクリック', async () => { await page.keyboard.type('pcs'); const s = await editorState(page); await page.click('[data-testid=outside-input]'); return s; });
  await unitCase('pcs + 別のセルをクリック', async () => { await page.keyboard.type('pcs'); const s = await editorState(page); await (await cellLocator(page, 'r20', 'note')).click(); return s; });
  await unitCase('pcs + ヘッダーのボタン(行を追加ではなく検索ボタン)', async () => { await page.keyboard.type('pcs'); const s = await editorState(page); await page.click('text=CSV を表示'); return s; });
  await unitCase('F2 + Backspace + Enter', async () => { await page.keyboard.press('F2'); await page.keyboard.press('Backspace'); const s = await editorState(page); await page.keyboard.press('Enter'); return s; });
  await unitCase('F2 + x + Backspace + Enter', async () => { await page.keyboard.press('F2'); await page.keyboard.type('x'); await page.keyboard.press('Backspace'); const s = await editorState(page); await page.keyboard.press('Enter'); return s; });
  await unitCase('F2 + Delete(入力欄の中) + Tab', async () => { await page.keyboard.press('F2'); await page.keyboard.press('Delete'); const s = await editorState(page); await page.keyboard.press('Tab'); return s; });
  await unitCase('F2 + IME 変換中(せっと)→確定 セット + Enter', async () => {
    await page.keyboard.press('F2');
    const cdp = await page.context().newCDPSession(page);
    await cdp.send('Input.imeSetComposition', { text: 'せっと', selectionStart: 3, selectionEnd: 3 });
    await page.waitForTimeout(100);
    const during = await editorState(page);
    await cdp.send('Input.insertText', { text: 'セット' });
    await cdp.detach();
    await page.waitForTimeout(100);
    const after = await editorState(page);
    await page.keyboard.press('Enter');
    return { during, after };
  });
  await unitCase('打ち始め IME 箱 → Tab', async () => { await ime(page, 'はこ', '箱'); const s = await editorState(page); await page.keyboard.press('Tab'); return s; });
  for (const r of res) console.log(JSON.stringify(r));
  console.log(logs.filter(l => !l.includes('DevTools')).join('\n'));
  await browser.close();
})();
