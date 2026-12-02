// 範囲を選んで状態に「出荷済み」を打って Ctrl+Enter(IME を CDP で)
const L = require('./lib.cjs');
(async () => {
  const { browser, page, context, logs } = await L.open();
  const p = (...a) => console.log(...a);
  const cdp = await context.newCDPSession(page);
  const st = (k) => page.evaluate((k) => window.__app.rows().find((x) => x.id === k).status, k);
  const ime = async (text) => {
    for (let i = 1; i <= text.length; i++) await cdp.send('Input.imeSetComposition', { text: text.slice(0, i), selectionStart: i, selectionEnd: i });
    await cdp.send('Input.insertText', { text });
  };
  p('before', await st('o-30'), await st('o-31'), await st('o-32'));
  // (a) F2 → IME で「出荷」→ Ctrl+Enter
  await L.clickCell(page, 'o-30', 'status');
  await page.keyboard.press('Shift+ArrowDown'); await page.keyboard.press('Shift+ArrowDown');
  await page.keyboard.press('F2'); await page.waitForTimeout(300);
  p('focused in editor', await page.evaluate(() => { const a = document.activeElement; return a.tagName + '.' + a.className + ' role=' + a.getAttribute('role'); }));
  await ime('しゅっか'); await page.waitForTimeout(100);
  await ime('出荷'); await page.waitForTimeout(300);
  p('highlight after IME', await page.evaluate(() => [...document.querySelectorAll('[role=option]')].filter((o) => o.getAttribute('aria-selected') === 'true' || o.hasAttribute('data-highlighted') || o.className.includes('active') || o.className.includes('highlight')).map((o) => o.textContent + ' ' + o.className).join(';')));
  await L.shot(page, '54-status-ime');
  await page.keyboard.press('Control+Enter'); await page.waitForTimeout(300);
  p('(a) after', await st('o-30'), await st('o-31'), await st('o-32'), 'active', JSON.stringify(await L.active(page)));
  // (b) ↓ で 出荷済み → Ctrl+Enter
  await L.clickCell(page, 'o-40', 'status');
  await page.keyboard.press('Shift+ArrowDown'); await page.keyboard.press('Shift+ArrowDown');
  await page.keyboard.press('Enter'); await page.waitForTimeout(300);
  p('editor after Enter?', await page.evaluate(() => !!document.querySelector('[role=listbox]')), 'active', JSON.stringify(await L.active(page)));
  await page.keyboard.press('F2'); await page.waitForTimeout(300);
  const opts = await page.evaluate(() => [...document.querySelectorAll('[role=option]')].map((o) => o.textContent + (o.getAttribute('aria-selected') === 'true' ? '*' : '')));
  p('options', opts.join(','));
  await page.keyboard.press('ArrowDown'); await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Control+Enter'); await page.waitForTimeout(300);
  p('(b) after', await st('o-40'), await st('o-41'), await st('o-42'));
  // (c) 打ち始め(IME のまま、F2 なし)
  await L.clickCell(page, 'o-50', 'status');
  await page.keyboard.press('Shift+ArrowDown');
  await ime('出荷済み'); await page.waitForTimeout(300);
  p('(c) editor open?', await page.evaluate(() => !!document.querySelector('[role=listbox]')));
  await page.keyboard.press('Control+Enter'); await page.waitForTimeout(300);
  p('(c) after', await st('o-50'), await st('o-51'));
  // (d) 品名(text)へ IME で打って Ctrl+Enter(F2 で開く)
  await L.clickCell(page, 'o-60', 'productName');
  await page.keyboard.press('Shift+ArrowDown');
  await page.keyboard.press('F2');
  await page.keyboard.press('Control+a');
  await ime('特注品'); await page.keyboard.press('Control+Enter'); await page.waitForTimeout(300);
  p('(d) after', await page.evaluate(() => window.__app.rows().filter((r) => ['o-60', 'o-61'].includes(r.id)).map((r) => r.productName).join('/')));
  await browser.close();
})();
