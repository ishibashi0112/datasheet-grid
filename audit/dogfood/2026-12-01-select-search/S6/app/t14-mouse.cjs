const { open, shot, cellLocator, rowOf, editorState } = require('./lib.cjs');
const url = process.argv[2] ?? 'http://localhost:5616/';
(async () => {
  const { browser, page, logs } = await open(url);
  const out = {};
  // ダブルクリック → 全選択 → 打って置き換え → 候補をクリック
  await (await cellLocator(page, 'r2', 'partCode')).dblclick();
  await page.waitForTimeout(300);
  out.dbl = await page.evaluate(() => { const i = document.querySelector('.ssg-cell-editor-input'); return { v: i?.value, s: i?.selectionStart, e: i?.selectionEnd }; });
  await page.keyboard.type('m10');
  await page.waitForTimeout(200);
  const opt = page.locator('[role=option]').nth(2);
  const optText = await opt.textContent();
  await opt.click();
  await page.waitForTimeout(300);
  const r2 = await rowOf(page, 'r2');
  out.clickOption = { optText, partCode: r2.partCode, spec: r2.spec, st: await editorState(page) };
  // 候補だけの列: 打ってから外をクリック → 取り消し
  const before3 = (await rowOf(page, 'r3')).partCode;
  await (await cellLocator(page, 'r3', 'partCode')).click();
  await page.keyboard.type('m10');
  await page.click('[data-testid=outside-input]');
  await page.waitForTimeout(300);
  out.outsideCancel = { before: before3, after: (await rowOf(page, 'r3')).partCode, st: await editorState(page), focus: await page.evaluate(() => document.activeElement?.getAttribute('data-testid')) };
  // スペースで打ち始め
  await (await cellLocator(page, 'r4', 'partCode')).click();
  await page.keyboard.press('Space');
  await page.waitForTimeout(200);
  out.space = await editorState(page);
  await page.keyboard.press('Escape');
  // 一致なし + Enter → 開いたまま
  await (await cellLocator(page, 'r5', 'partCode')).click();
  await page.keyboard.type('zzzz');
  await page.waitForTimeout(200);
  await page.keyboard.press('Enter');
  await page.waitForTimeout(200);
  out.noMatchEnter = await editorState(page);
  console.log(await shot(page, '14-nomatch'));
  await page.keyboard.press('Escape');
  // PageDown / End / Home
  await (await cellLocator(page, 'r6', 'partCode')).click();
  await page.keyboard.press('F2');
  await page.waitForTimeout(200);
  const s0 = await editorState(page);
  await page.keyboard.press('PageDown');
  const s1 = await editorState(page);
  await page.keyboard.press('PageUp');
  await page.keyboard.press('PageUp');
  const s2 = await editorState(page);
  out.paging = [s0.ad, s1.ad, s2.ad];
  // ↑ を先頭で
  for (let i = 0; i < 3; i++) await page.keyboard.press('ArrowUp');
  out.upAtTop = (await editorState(page)).ad;
  await page.keyboard.press('Escape');
  // Shift+Tab で確定して左へ
  await (await cellLocator(page, 'r7', 'supplier')).click();
  await page.keyboard.type('s-0010');
  await page.keyboard.press('Shift+Tab');
  await page.waitForTimeout(200);
  out.shiftTab = { supplier: (await rowOf(page, 'r7')).supplier, active: await page.evaluate(() => document.querySelector('.ssg-bottom-bar, .ssg-status-bar')?.textContent?.slice(0, 80)) };
  console.log(JSON.stringify(out, null, 1));
  console.log(logs.filter(l => !l.includes('DevTools')).join('\n'));
  await browser.close();
})();
