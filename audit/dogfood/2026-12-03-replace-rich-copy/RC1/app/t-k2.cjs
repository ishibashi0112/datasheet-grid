const h = require('./h.cjs');
(async () => {
  const { browser, context, page, logs } = await h.open();
  const log = (...a) => console.log(a.map(x => typeof x === 'string' ? x : JSON.stringify(x)).join(' '));
  const sortBy = async (title) => { await page.locator('[role=columnheader]', { hasText: title }).first().click({ modifiers: ['Shift'] }); await page.waitForTimeout(500); };
  const topRows = () => page.evaluate(() => [...document.querySelectorAll('.ssg-body-row[data-pane=center]')].sort((a, b) => a.dataset.rowIndex - b.dataset.rowIndex).slice(0, 4).map(r => r.dataset.rowKey + ' ' + r.querySelector('[data-ssg-col-key=customer]')?.textContent));
  // G2 やり直し: 取引先で並べ替え → 1 件ずつ置換(置換で行が移る)
  await sortBy('取引先');
  log('G2 並べ替え後の先頭:', await topRows());
  const r2b = await h.rows(page);
  await h.clickCell(page, (await topRows())[0].split(' ')[0], 'item');
  await h.openReplace(page, '(株)', '株式会社');
  const seq = [];
  for (let i = 0; i < 6; i++) { const s = await h.findState(page); seq.push(s.act + ' ' + s.count); await page.keyboard.press('Enter'); await page.waitForTimeout(300); }
  const r2 = await h.rows(page);
  log('  Enter 6 回の当たりの移り:', seq, h.diff(r2b, r2), await h.findState(page));
  log('  先頭:', await topRows());
  await h.shot(page, 'g2-sorted');
  // すべて置換(並べ替え中)
  await h.replaceAllBtn(page);
  log('  すべて置換:', await h.findState(page), h.diff(r2b, await h.rows(page)).length);
  await page.locator('input[aria-label="置換後の文字"]').press('Escape').catch(() => {});
  await page.keyboard.press('Escape');
  await page.waitForTimeout(200);
  log('  検索バー', await page.locator('.ssg-find-bar').count());
  // K4: 見出しつきでコピー → 並べ替えを変える → 貼る
  const tr = await topRows();
  await h.clickCell(page, tr[0].split(' ')[0], 'customer');
  await h.clickCell(page, tr[1].split(' ')[0], 'item', { modifiers: ['Shift'] });
  await page.keyboard.press('Control+c'); await page.waitForTimeout(300);
  log('K4 コピー TSV:', JSON.stringify((await h.readClip(page))['text/plain']));
  await sortBy('品名');
  const r4b = await h.rows(page);
  const tr2 = await topRows();
  await h.clickCell(page, tr2[2].split(' ')[0], 'customer');
  await page.keyboard.press('Control+v'); await page.waitForTimeout(500);
  log('K4 並べ替えを変えてから貼る:', h.diff(r4b, await h.rows(page)), '無効セル', await page.evaluate(() => window.__rc1.grid().getInvalidCells().map(c => c.columnKey + ':' + c.message)));
  // K2: 1 セルのコピーを 1 行の入力欄に貼る
  await h.clickCell(page, tr2[0].split(' ')[0], 'id');
  await page.keyboard.press('Control+c'); await page.waitForTimeout(300);
  const c2 = await h.readClip(page);
  const p2 = await context.newPage();
  await p2.goto(h.URL + 'paste.html');
  await p2.locator('#one').click(); await p2.keyboard.press('Control+v');
  log('K2 受注番号 1 セルのコピー:', JSON.stringify(c2['text/plain']), '→ 1 行の入力欄に貼ると:', JSON.stringify(await p2.locator('#one').inputValue()));
  log('logs:', logs);
  await browser.close();
})();
