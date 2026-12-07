// ↓ で表へ戻った後の document の選択と、IME の入る先
const { open, counts, filters, filterInput } = require('../pw/lib.cjs');
(async () => {
  const { browser, page, logs } = await open(process.argv[2] || '');
  const out = [];
  const cdp = await page.context().newCDPSession(page);
  const sel = () => page.evaluate(() => { const s = document.getSelection(); const a = document.activeElement; return { type: s.type, anchor: s.anchorNode ? (s.anchorNode.nodeType === 1 ? s.anchorNode.className : s.anchorNode.parentElement?.className) : null, rangeCount: s.rangeCount, focus: `${a?.tagName}.${a?.className?.split(' ')[0]}` }; });
  await (await filterInput(page, 'staff')).click();
  await page.keyboard.type('佐藤');
  await page.keyboard.press('Enter');
  await page.waitForTimeout(300);
  out.push('欄の中: ' + JSON.stringify(await sel()));
  await page.keyboard.press('ArrowDown');
  await page.waitForTimeout(300);
  out.push('↓ の後: ' + JSON.stringify(await sel()));
  await page.evaluate(() => { window.__ev = []; for (const t of ['keydown', 'compositionstart', 'beforeinput', 'input', 'focusin', 'focusout']) document.addEventListener(t, (e) => window.__ev.push(`${t}:${(e.target.className || e.target.tagName || '').toString().split(' ')[0]}:${e.key ?? e.inputType ?? e.data ?? ''}`), true); });
  // 本物の IME に近い順: keydown(229) → composition
  await cdp.send('Input.dispatchKeyEvent', { type: 'rawKeyDown', key: 'Process', code: 'KeyS', windowsVirtualKeyCode: 229 });
  await cdp.send('Input.imeSetComposition', { text: 's', selectionStart: 1, selectionEnd: 1 });
  await cdp.send('Input.dispatchKeyEvent', { type: 'keyUp', key: 's', code: 'KeyS', windowsVirtualKeyCode: 83 });
  await page.waitForTimeout(100);
  out.push('keydown(229)+変換 s の後: ' + JSON.stringify(await sel()) + ' staff=' + await (await filterInput(page, 'staff')).inputValue());
  for (const t of ['す', 'すず', 'すずき']) { await cdp.send('Input.imeSetComposition', { text: t, selectionStart: t.length, selectionEnd: t.length }); await page.waitForTimeout(60); }
  await cdp.send('Input.insertText', { text: '鈴木' });
  await page.waitForTimeout(500);
  out.push('確定の後: ' + JSON.stringify(await sel()) + ' staff=' + await (await filterInput(page, 'staff')).inputValue() + ' f=' + JSON.stringify((await filters(page)).columnFilters) + ' shown=' + (await counts(page)).shown + ' editing=' + await page.evaluate(() => document.querySelector('.ssg-cell-editor-input')?.value ?? null));
  out.push('events=' + JSON.stringify(await page.evaluate(() => window.__ev)));
  console.log(out.join('\n'));
  await browser.close();
})();
