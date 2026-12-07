// 日本語の変換中に打つ(CDP)
const { open, counts, filters, filterInput } = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await open(process.argv[2] || '');
  const out = [];
  const cdp = await page.context().newCDPSession(page);
  const st = async (label) => out.push(`${label}: input=${JSON.stringify(await (await filterInput(page, 'staff')).inputValue())} f=${JSON.stringify((await filters(page)).columnFilters.staff ?? null)} shown=${(await counts(page)).shown} log=${await page.evaluate(() => window.__filtersLog.length)}`);
  await (await filterInput(page, 'staff')).click();
  await st('前');
  for (const t of ['s', 'さ', 'さt', 'さと', 'さとう']) {
    await cdp.send('Input.imeSetComposition', { text: t, selectionStart: t.length, selectionEnd: t.length });
    await page.waitForTimeout(150);
  }
  await page.waitForTimeout(600);
  await st('変換中(さとう)で 600ms 待つ');
  await cdp.send('Input.imeSetComposition', { text: '佐藤', selectionStart: 2, selectionEnd: 2 });
  await page.waitForTimeout(400);
  await st('変換候補 佐藤 で 400ms');
  // Enter で確定(変換確定の Enter は絞り込みの Enter とは別のはず)
  await cdp.send('Input.insertText', { text: '佐藤' });
  await page.waitForTimeout(100);
  await st('確定 直後');
  await page.waitForTimeout(400);
  await st('確定 400ms 後');
  // 続けて変換中に Enter キー(keydown isComposing)
  await cdp.send('Input.imeSetComposition', { text: 'あや', selectionStart: 2, selectionEnd: 2 });
  await page.waitForTimeout(100);
  // composition 中の Enter: CDP で keyCode 229 の keydown を送る
  await cdp.send('Input.dispatchKeyEvent', { type: 'rawKeyDown', key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 229 });
  await cdp.send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 229 });
  await page.waitForTimeout(100);
  await st('変換中に Enter(229)');
  await cdp.send('Input.insertText', { text: '彩' });
  await page.waitForTimeout(500);
  await st('彩 を確定 500ms 後');
  // 変換中に Esc (229)
  await cdp.send('Input.imeSetComposition', { text: 'たろう', selectionStart: 3, selectionEnd: 3 });
  await cdp.send('Input.dispatchKeyEvent', { type: 'rawKeyDown', key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 229 });
  await cdp.send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 229 });
  await page.waitForTimeout(100);
  out.push('変換中に Esc(229) focus=' + await page.evaluate(() => document.activeElement?.className));
  await cdp.send('Input.imeSetComposition', { text: '', selectionStart: 0, selectionEnd: 0 });
  await page.waitForTimeout(500);
  await st('変換を消して 500ms');
  // 件数(数)の欄で全角 IME: ＞＝２０
  await (await filterInput(page, 'count')).click();
  await cdp.send('Input.imeSetComposition', { text: '＞＝２０', selectionStart: 4, selectionEnd: 4 });
  await page.waitForTimeout(500);
  out.push('件数 変換中 ＞＝２０ f=' + JSON.stringify((await filters(page)).columnFilters.count ?? null));
  await cdp.send('Input.insertText', { text: '＞＝２０' });
  await page.waitForTimeout(500);
  out.push('件数 確定 ＞＝２０ f=' + JSON.stringify((await filters(page)).columnFilters.count ?? null) + ' input=' + await (await filterInput(page, 'count')).inputValue());
  await page.locator('#memo').click();
  await page.waitForTimeout(200);
  out.push('離れた後 input=' + await (await filterInput(page, 'count')).inputValue() + ' face=' + await page.evaluate(() => document.querySelector('[data-ssg-header-filter-key="count"] .ssg-header-filter-operator-face').textContent));
  // 日付: １２／１
  await (await filterInput(page, 'date')).click();
  await cdp.send('Input.insertText', { text: '≧１２／１' });
  await page.waitForTimeout(500);
  out.push('日付 ≧１２／１ f=' + JSON.stringify((await filters(page)).columnFilters.date ?? null));
  console.log(out.join('\n'));
  console.log(logs.filter((l) => !l.includes('[vite]')).join('\n'));
  await browser.close();
})();
