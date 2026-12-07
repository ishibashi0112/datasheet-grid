const L = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await L.open({ query: '?motion=off' });
  const cdp = await page.context().newCDPSession(page);
  const inp = L.input(page, 'name');
  await inp.click();
  // 変換中: ろ → ろく → ろっか → 六角
  const steps = ['r', 'ろ', 'ろk', 'ろっk', 'ろっか', 'ろっかk', 'ろっかく'];
  const t0 = Date.now();
  for (const s of steps) {
    await cdp.send('Input.imeSetComposition', { text: s, selectionStart: s.length, selectionEnd: s.length });
    await page.waitForTimeout(150);
  }
  await page.waitForTimeout(600); // 変換中のまま待つ
  console.log('during composition', Date.now() - t0, 'ms: value', await inp.inputValue(), JSON.stringify((await L.filters(page)).columnFilters), 'log', await L.logLen(page), (await L.counts(page)).shown);
  await cdp.send('Input.imeSetComposition', { text: '六角', selectionStart: 2, selectionEnd: 2 });
  await page.waitForTimeout(500);
  console.log('converted (still composing):', await inp.inputValue(), JSON.stringify((await L.filters(page)).columnFilters));
  await cdp.send('Input.insertText', { text: '六角' });
  const tc = Date.now();
  let at = null;
  for (let i = 0; i < 50; i++) {
    const f = JSON.stringify((await L.filters(page)).columnFilters);
    if (f !== '{}') { at = Date.now() - tc; break; }
    await page.waitForTimeout(20);
  }
  console.log('after commit applied in', at, 'ms', JSON.stringify((await L.filters(page)).columnFilters));
  await L.settle(page, 600);
  console.log('count', (await L.counts(page)).shown, 'expect', await L.expectCount(page, "r => r.name.includes('六角')"));
  // 確定後に Enter(IME の確定の Enter と区別)
  // 続けて 変換中に Enter を押す(確定の Enter)
  await cdp.send('Input.imeSetComposition', { text: 'ぼ', selectionStart: 1, selectionEnd: 1 });
  await page.waitForTimeout(100);
  await cdp.send('Input.imeSetComposition', { text: 'ぼると', selectionStart: 3, selectionEnd: 3 });
  await page.waitForTimeout(100);
  await cdp.send('Input.imeSetComposition', { text: 'ボルト', selectionStart: 3, selectionEnd: 3 });
  await page.waitForTimeout(800);
  console.log('2nd composition pending:', await inp.inputValue(), JSON.stringify((await L.filters(page)).columnFilters));
  await cdp.send('Input.insertText', { text: 'ボルト' });
  await L.settle(page, 700);
  console.log('2nd committed:', await inp.inputValue(), JSON.stringify((await L.filters(page)).columnFilters), (await L.counts(page)).shown, 'expect', await L.expectCount(page, "r => r.name.includes('六角ボルト')"));

  // 数の欄で全角の IME
  const pin = L.input(page, 'price');
  await pin.click();
  await cdp.send('Input.imeSetComposition', { text: '＞', selectionStart: 1, selectionEnd: 1 });
  await page.waitForTimeout(100);
  await cdp.send('Input.imeSetComposition', { text: '＞１０００', selectionStart: 5, selectionEnd: 5 });
  await page.waitForTimeout(600);
  console.log('price composing:', await pin.inputValue(), JSON.stringify((await L.filters(page)).columnFilters.price), 'invalid', await pin.getAttribute('aria-invalid'));
  await cdp.send('Input.insertText', { text: '＞１０００' });
  await L.settle(page, 700);
  console.log('price committed:', await pin.inputValue(), JSON.stringify((await L.filters(page)).columnFilters.price), 'invalid', await pin.getAttribute('aria-invalid'));
  await page.mouse.click(700, 600);
  await page.waitForTimeout(200);
  console.log('price after blur:', await pin.inputValue(), 'op', await L.cell(page, 'price').locator('.ssg-header-filter-operator-face').textContent());
  console.log('logLen', await L.logLen(page));
  console.log(logs.filter((l) => !l.includes('vite') && !l.includes('DevTools')));
  await browser.close();
})();
