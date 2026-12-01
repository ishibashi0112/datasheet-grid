const { open, shot, cellLocator, rowOf, editorState } = require('./lib.cjs');
const url = process.argv[2] ?? 'http://localhost:5616/';
(async () => {
  const { browser, page, logs } = await open(url);
  const pos = () => page.evaluate(() => {
    const p = document.querySelector('.ssg-select-editor-popover'); const e = document.querySelector('.ssg-cell-editor');
    const r = (el) => { if (!el) return null; const b = el.getBoundingClientRect(); return [Math.round(b.left), Math.round(b.top), Math.round(b.width), Math.round(b.height)]; };
    const o = document.querySelector('.ssg-select-editor-option'); const cs = o ? getComputedStyle(o) : null;
    const inp = document.querySelector('.ssg-cell-editor-input'); const ics = inp ? getComputedStyle(inp) : null;
    return { popover: r(p), editor: r(e), optFont: cs && [cs.fontFamily.slice(0, 40), cs.fontSize, cs.lineHeight], inputFont: ics && [ics.fontFamily.slice(0, 40), ics.fontSize, ics.borderTopWidth, ics.outlineStyle, ics.backgroundColor, ics.padding] };
  });
  const out = {};
  // 単位(72px)を F2 で
  await (await cellLocator(page, 'r1', 'unit')).click();
  await page.keyboard.press('F2');
  await page.waitForTimeout(300);
  out.unit = await pos();
  console.log(await shot(page, '12-unit-open'));
  await page.keyboard.press('Escape');
  // 区分(search なし)
  await (await cellLocator(page, 'r1', 'category')).click();
  await page.keyboard.press('F2');
  await page.waitForTimeout(300);
  out.category = await pos();
  console.log(await shot(page, '12-category-open'));
  await page.keyboard.press('Escape');
  // 仕入先を読みがなで(IME)
  await (await cellLocator(page, 'r1', 'supplier')).click();
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Input.imeSetComposition', { text: 'やまだ', selectionStart: 3, selectionEnd: 3 });
  await cdp.send('Input.insertText', { text: 'やまだ' });
  await page.waitForTimeout(300);
  out.supplierReading = { ...(await pos()), st: await editorState(page) };
  console.log(await shot(page, '12-supplier-reading'));
  await page.keyboard.press('Escape');
  // 全角カナ/半角カナ
  await (await cellLocator(page, 'r2', 'partCode')).click();
  await cdp.send('Input.imeSetComposition', { text: 'ﾎﾞﾙﾄ', selectionStart: 4, selectionEnd: 4 });
  await cdp.send('Input.insertText', { text: 'ﾎﾞﾙﾄ' });
  await page.waitForTimeout(300);
  out.hankaku = { st: await editorState(page) };
  console.log(await shot(page, '12-part-hankaku'));
  await page.keyboard.press('Escape');
  // 下の方の行で開く
  await page.mouse.move(700, 500);
  await page.mouse.wheel(0, 200);
  await page.waitForTimeout(300);
  const lastVisible = await page.evaluate(() => { const rows = [...document.querySelectorAll('.ssg-body-row[data-pane=center][data-row-key]')]; const vh = document.querySelector('.ssg-total-row')?.getBoundingClientRect().top ?? 800; const vis = rows.filter(r => r.getBoundingClientRect().bottom <= vh); vis.sort((a, b) => b.getBoundingClientRect().top - a.getBoundingClientRect().top); return vis[0]?.getAttribute('data-row-key'); });
  await (await cellLocator(page, lastVisible, 'supplier')).click();
  await page.keyboard.press('Enter');
  await page.waitForTimeout(300);
  out.bottom = { row: lastVisible, ...(await pos()) };
  console.log(await shot(page, '12-bottom-open'));
  await page.keyboard.press('Escape');
  console.log(JSON.stringify(out, null, 1));
  console.log(logs.filter(l => !l.includes('DevTools')).join('\n'));
  await browser.close();
})();
