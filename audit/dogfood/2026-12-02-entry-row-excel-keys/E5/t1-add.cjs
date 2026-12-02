// 入力行に打って足す: Enter / 最後の列の Tab / 別の行を押す / グリッドの外のボタン / Escape で捨てる
const { open, changes, rowsLen, lastRows } = require('./lib.cjs');
const q = process.argv[2] || '';
const tag = q.includes('store') ? 'store' : 'signal';
(async () => {
  const { browser, page, logs } = await open(q);
  const out = [];
  const log = (...a) => { const s = a.map((x) => typeof x === 'string' ? x : JSON.stringify(x)).join(' '); out.push(s); console.log(s); };
  const calls = () => page.evaluate(() => window.__e5.createRowCalls());
  const bar = () => page.evaluate(() => [...document.querySelectorAll('.ssg-bar-chip--unsaved, .ssg-bottom-bar, [class*=bottom-bar]')].map((e) => e.textContent).join(' | '));
  const status = () => page.textContent('#status');
  const newRowState = () => page.evaluate(() => { const r = document.querySelector('.ssg-body-row--new[data-pane=left]'); return r && { state: r.getAttribute('data-ssg-new-row'), key: r.getAttribute('data-row-key'), hdr: r.querySelector('.ssg-row-header-cell')?.textContent, hdrLabel: r.querySelector('.ssg-row-header-cell')?.getAttribute('aria-label'), text: r.textContent }; });

  log('rows', await rowsLen(page), 'createRow calls', await calls());
  // 1) 明細を追加ボタン → focusNewRow
  await page.click('#btn-add');
  await page.waitForTimeout(300);
  log('after focusNewRow: active', await page.evaluate(() => document.activeElement?.className), await newRowState(), 'calls', await calls());
  await page.screenshot({ path: `shots/t1-${tag}-01-focus.png` });
  // 2) 打ち始め → 下書き。Tab で横へ。最後に Enter
  await page.keyboard.type('prt-9001');
  await page.waitForTimeout(100);
  log('typing: calls', await calls(), await newRowState());
  await page.keyboard.press('Tab');
  await page.keyboard.type('テスト部品 A');
  await page.keyboard.press('Tab');
  await page.keyboard.type('3');
  await page.keyboard.press('Tab');
  await page.keyboard.type('1200');
  await page.waitForTimeout(100);
  log('draft before Enter', await newRowState(), 'rows', await rowsLen(page));
  await page.screenshot({ path: `shots/t1-${tag}-02-draft.png` });
  await page.keyboard.press('Enter');
  await page.waitForTimeout(300);
  log('after Enter: rows', await rowsLen(page), 'last', await lastRows(page, 1), 'calls', await calls());
  log('newRow', await newRowState(), 'status', await status());
  let c = await changes(page);
  log('changes', { addedCount: c.addedCount, rowCount: c.rowCount, cellCount: c.cellCount, added: c.added.map((a) => a.row.code) });
  log('bar', await bar());
  await page.screenshot({ path: `shots/t1-${tag}-03-added.png` });
  // active cell location after Enter
  log('active cell', await page.evaluate(() => { const a = document.querySelector('.ssg-body-cell--active, [data-active=true], .ssg-active-cell'); return a && a.outerHTML.slice(0, 200); }));
  // 3) 2 行目: 最後の列まで Tab
  await page.keyboard.type('wrk-9002');  // active should be on unitPrice? Enter moves to next input row same column
  await page.waitForTimeout(100);
  log('typed in new row (same column as Enter?)', await newRowState());
  await page.keyboard.press('Escape'); // cancel editor
  await page.waitForTimeout(100);
  log('after Escape (editor cancel)', await newRowState(), 'calls', await calls());
  await page.keyboard.press('Escape'); // discard draft (if any)
  await page.waitForTimeout(100);
  log('after 2nd Escape', await newRowState(), 'rows', await rowsLen(page));
  // go to first column of input row
  await page.click('#btn-add');
  await page.waitForTimeout(200);
  await page.keyboard.type('wrk-9002');
  for (const v of ['据付作業 追加', '1', '50000']) { await page.keyboard.press('Tab'); await page.keyboard.type(v); }
  await page.keyboard.press('Tab'); // amount is readonly -> skip? -> category
  log('at category?', await page.evaluate(() => document.activeElement?.outerHTML.slice(0, 120)));
  await page.keyboard.press('Tab'); // dueDate
  await page.keyboard.press('Tab'); // last column Tab -> commit
  await page.waitForTimeout(300);
  log('after last Tab: rows', await rowsLen(page), 'last', await lastRows(page, 1), 'calls', await calls());
  log('newRow', await newRowState());
  // 4) 3 行目: 打って別の行をクリック
  await page.click('#btn-add');
  await page.keyboard.type('exp-9003');
  await page.keyboard.press('Tab');
  await page.keyboard.type('運搬費 追加');
  await page.keyboard.press('Enter'); // hmm Enter commits row. use click instead below
  await page.waitForTimeout(300);
  log('after Enter on name: rows', await rowsLen(page), 'last', (await lastRows(page, 1))[0].code);
  await page.click('#btn-add');
  await page.keyboard.type('exp-9004');
  await page.keyboard.press('Tab');
  await page.waitForTimeout(100);
  log('draft (not editing)', await newRowState(), 'rows', await rowsLen(page));
  // click another data row
  const other = page.locator('.ssg-body-row[data-pane=center]:not(.ssg-body-row--new) [data-ssg-col-key=name]').first();
  await other.click();
  await page.waitForTimeout(300);
  log('after click other row: rows', await rowsLen(page), 'last', (await lastRows(page, 1))[0].code, 'newRow', await newRowState());
  // 5) グリッドの外のボタン(すべて取り消す ではなく 失敗の select)を押す
  await page.click('#btn-add');
  await page.keyboard.type('exp-9005');
  await page.waitForTimeout(100);
  await page.click('#fail-mode');
  await page.keyboard.press('Escape');
  await page.waitForTimeout(300);
  log('after click outside (editing): rows', await rowsLen(page), 'last', (await lastRows(page, 1))[0].code, 'newRow', await newRowState());
  // 6) Escape で捨てる
  await page.click('#btn-add');
  await page.keyboard.type('exp-9006');
  await page.keyboard.press('Tab');
  await page.waitForTimeout(100);
  log('draft', await newRowState());
  await page.keyboard.press('Escape');
  await page.waitForTimeout(200);
  log('after Escape on draft: rows', await rowsLen(page), 'newRow', await newRowState(), 'calls', await calls());
  // open and close without writing -> createRow not called again
  const before = await calls();
  await page.keyboard.press('F2'); await page.keyboard.press('Escape'); await page.keyboard.press('Escape');
  await page.keyboard.press('F2'); await page.keyboard.press('Enter');
  await page.waitForTimeout(200);
  log('F2/Esc/F2/Enter empty: calls', before, '->', await calls(), 'rows', await rowsLen(page), 'newRow', await newRowState());
  c = await changes(page);
  log('final changes', { addedCount: c.addedCount, rowCount: c.rowCount, added: c.added.map((a) => [a.key, a.row.code, a.row.name]) });
  log('status', await status());
  log('bar', await bar());
  await page.screenshot({ path: `shots/t1-${tag}-04-final.png` });
  console.log('--- console');
  console.log(logs.join('\n'));
  await browser.close();
})();
