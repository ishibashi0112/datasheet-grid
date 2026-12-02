// Excel のキー: Ctrl+X → Ctrl+V で行の中身を別の行へ / 元に戻す / Ctrl+D / Ctrl+Enter / Ctrl+; / Shift+Space / Ctrl+Space
const L = require('./lib.cjs');
const { NEW } = L;
(async () => {
  const { browser, page, logs } = await L.open();
  const p = (...a) => console.log(...a);
  const row = (k) => page.evaluate((k) => { const r = window.__app.rows().find((x) => x.id === k); return r ? [r.customer, r.staff, r.productCode, r.productName, r.qty, r.unitPrice, r.dueDate, r.status, r.note].join('|') : null; }, k);
  const bar = () => page.evaluate(() => document.querySelector('.ssg-bar--bottom')?.innerText.replace(/\s+/g, ' '));
  // --- 切り取り: o-3 の 品番〜備考 を o-8 へ
  p('o-3 before', await row('o-3'), '\no-8 before', await row('o-8'));
  await L.clickCell(page, 'o-3', 'productCode');
  await L.clickCell(page, 'o-3', 'note', { modifiers: ['Shift'] });
  await page.keyboard.press('Control+x'); await page.waitForTimeout(300);
  p('clipboard', JSON.stringify(await page.evaluate(() => navigator.clipboard.readText())));
  await L.shot(page, '50-cut-marquee');
  const marquee = await page.evaluate(() => [...document.querySelectorAll('.ssg-root [class*="copy"]')].map((e) => e.className));
  p('copy-range els', JSON.stringify(marquee));
  await L.clickCell(page, 'o-8', 'productCode');
  await page.keyboard.press('Control+v'); await page.waitForTimeout(400);
  p('o-3 after', await row('o-3'), '\no-8 after', await row('o-8'));
  p('changes', JSON.stringify(await L.changes(page)));
  await L.shot(page, '51-after-cut-paste');
  await page.keyboard.press('Control+z'); await page.waitForTimeout(400);
  p('undo: o-3', await row('o-3'), '\nundo: o-8', await row('o-8'));
  p('changes after undo', JSON.stringify(await L.changes(page)));
  // 切り取り → 入力行へ貼る(行の移動)
  await L.clickCell(page, 'o-4', 'customer');
  await L.clickCell(page, 'o-4', 'note', { modifiers: ['Shift'] });
  await page.keyboard.press('Control+x'); await page.waitForTimeout(200);
  await page.click('[data-testid=add]'); await page.waitForTimeout(300);
  p('active at new row', JSON.stringify(await L.active(page)));
  await page.keyboard.press('Control+v'); await page.waitForTimeout(500);
  const last = (await L.rowsInfo(page)).last.slice(-1)[0];
  p('o-4 after cut→newRow', await row('o-4'), '\nnew', await row(last.id), last.orderNo);
  p('changes', JSON.stringify(await L.changes(page)));
  await page.keyboard.press('Control+z'); await page.waitForTimeout(400);
  p('undo: o-4', await row('o-4'), 'rows', (await L.rowsInfo(page)).length, 'changes', JSON.stringify(await L.changes(page)));

  // --- Ctrl+D: o-20..o-25 の納期
  for (const k of ['o-20', 'o-21', 'o-22', 'o-23', 'o-24', 'o-25']) p(k, await row(k));
  await L.clickCell(page, 'o-20', 'dueDate');
  await L.clickCell(page, 'o-25', 'dueDate', { modifiers: ['Shift'] });
  await page.keyboard.press('Control+d'); await page.waitForTimeout(400);
  for (const k of ['o-20', 'o-21', 'o-25']) p('after Ctrl+D', k, await row(k));
  p('url still same?', page.url());
  // 1 行だけで Ctrl+D (上の行)
  await L.clickCell(page, 'o-27', 'status');
  await page.keyboard.press('Control+d'); await page.waitForTimeout(300);
  p('o-26/o-27 status', await row('o-26'), '/', await row('o-27'));
  // --- Ctrl+Enter: o-30..o-34 の状態に「出荷済み」
  await L.clickCell(page, 'o-30', 'status');
  await L.clickCell(page, 'o-34', 'status', { modifiers: ['Shift'] });
  await page.keyboard.press('F2'); await page.waitForTimeout(300);
  p('select editor opened?', await page.evaluate(() => document.querySelector('[role=listbox]') ? [...document.querySelectorAll('[role=option]')].map((o) => o.textContent).join(',') : 'no listbox'));
  await page.keyboard.type('出荷'); await page.waitForTimeout(300);
  p('highlight', await page.evaluate(() => [...document.querySelectorAll('[role=option][aria-selected=true], [role=option][data-highlighted]')].map((o) => o.textContent).join(',')));
  await page.keyboard.press('Control+Enter'); await page.waitForTimeout(400);
  for (const k of ['o-30', 'o-32', 'o-34', 'o-35']) p('after Ctrl+Enter', k, await row(k));
  p('active', JSON.stringify(await L.active(page)), 'bar', await bar());
  await L.shot(page, '52-ctrl-enter-status');
  // 打ち始めで(F2 なし): 品名に 'ABC' と打って Ctrl+Enter
  await L.clickCell(page, 'o-40', 'productCode');
  await L.clickCell(page, 'o-43', 'productCode', { modifiers: ['Shift'] });
  await page.keyboard.type('SET-01'); await page.keyboard.press('Control+Enter'); await page.waitForTimeout(300);
  for (const k of ['o-40', 'o-43', 'o-44']) p('after type+Ctrl+Enter', k, await row(k));
  // --- Ctrl+; 納期
  await L.clickCell(page, 'o-50', 'dueDate');
  await L.clickCell(page, 'o-52', 'dueDate', { modifiers: ['Shift'] });
  await page.keyboard.press('Control+;'); await page.waitForTimeout(300);
  for (const k of ['o-50', 'o-52']) p('after Ctrl+;', k, await row(k));
  await L.clickCell(page, 'o-53', 'qty');
  await page.keyboard.press('Control+;'); await page.waitForTimeout(300);
  p('Ctrl+; on qty', await row('o-53'));
  // --- Shift+Space / Ctrl+Space
  await L.clickCell(page, 'o-60', 'productName');
  await page.keyboard.press('Shift+Space'); await page.waitForTimeout(200);
  p('after Shift+Space bar', await bar());
  await page.keyboard.press('Control+Space'); await page.waitForTimeout(200);
  p('after Ctrl+Space bar', await bar());
  await L.shot(page, '53-ctrl-space');
  p('changes total', JSON.stringify((await L.changes(page)).rows.map((r) => r.orderNo + ':' + r.cols.join(','))));
  p(logs.filter((l) => !l.includes('vite') && !l.includes('DevTools')).join('\n'));
  await browser.close();
})();
