const { open, shot, cellLocator, ime, rowOf, editorState } = require('./lib.cjs');
const url = process.argv[2] ?? 'http://localhost:5616/';
(async () => {
  const { browser, page, logs } = await open(url);
  const res = [];
  async function unitCase(id, name, fn) {
    await (await cellLocator(page, id, 'unit')).click();
    await page.waitForTimeout(150);
    const before = (await rowOf(page, id)).unit;
    const mid = await fn();
    await page.waitForTimeout(250);
    const r = await rowOf(page, id);
    const inv = await page.evaluate((id) => { const c = document.querySelector(`.ssg-body-row[data-pane=center][data-row-key="${id}"] [data-ssg-col-key=unit]`); return c ? { cls: c.className, ariaInvalid: c.getAttribute('aria-invalid'), desc: c.getAttribute('aria-description') } : null; }, id);
    res.push({ name, before, after: r.unit, mid, invalid: inv?.ariaInvalid, desc: inv?.desc });
  }
  await unitCase('r1', 'IME 袋 + Enter', async () => { await ime(page, 'ふくろ', '袋'); const s = await editorState(page); await page.keyboard.press('Enter'); return s; });
  await unitCase('r2', 'KG + Enter', async () => { await page.keyboard.type('KG'); const s = await editorState(page); await page.keyboard.press('Enter'); return s; });
  await unitCase('r3', 'IME ｋｇ + Enter', async () => { await ime(page, 'ｋｇ', 'ｋｇ'); const s = await editorState(page); await page.keyboard.press('Enter'); return s; });
  await unitCase('r4', 'pcs + 外の入力欄をクリック', async () => { await page.keyboard.type('pcs'); const s = await editorState(page); await page.click('[data-testid=outside-input]'); return s; });
  await unitCase('r5', 'k + ↓ + Enter', async () => { await page.keyboard.type('k'); await page.keyboard.press('ArrowDown'); const s = await editorState(page); await page.keyboard.press('Enter'); return s; });
  await unitCase('r6', 'F2 + Enter (打たない)', async () => { await page.keyboard.press('F2'); const s = await editorState(page); await page.keyboard.press('Enter'); return s; });
  await unitCase('r7', 'F2 + Backspace 全消し + Enter', async () => { await page.keyboard.press('F2'); await page.keyboard.press('Backspace'); const s = await editorState(page); await page.keyboard.press('Enter'); return s; });
  await unitCase('r8', '" m " + Tab', async () => { await page.keyboard.type(' m '); const s = await editorState(page); await page.keyboard.press('Tab'); return s; });
  await unitCase('r9', 'pcs + Escape', async () => { await page.keyboard.type('pcs'); const s = await editorState(page); await page.keyboard.press('Escape'); return s; });
  await unitCase('r10', 'pcs + 別のセルをクリック', async () => { await page.keyboard.type('pcs'); const s = await editorState(page); await (await cellLocator(page, 'r12', 'note')).click(); return s; });
  await unitCase('r11', 'セット + IME 変換中に Enter', async () => {
    await page.keyboard.type('s');
    const cdp = await page.context().newCDPSession(page);
    await cdp.send('Input.imeSetComposition', { text: 'せっと', selectionStart: 3, selectionEnd: 3 });
    const s = await editorState(page);
    await cdp.send('Input.insertText', { text: 'セット' });
    await cdp.detach();
    await page.waitForTimeout(100);
    const s2 = await editorState(page);
    await page.keyboard.press('Enter');
    return { during: s, after: s2 };
  });
  await page.waitForTimeout(300);
  // 袋の印を見る
  await (await cellLocator(page, 'r1', 'unit')).hover();
  await page.waitForTimeout(700);
  console.log(await shot(page, '05-unit-marks'));
  for (const r of res) console.log(JSON.stringify(r));
  console.log('changes', await page.evaluate(() => window.__rowsChanges));
  console.log(logs.filter(l => !l.includes('DevTools')).join('\n'));
  await browser.close();
})();
