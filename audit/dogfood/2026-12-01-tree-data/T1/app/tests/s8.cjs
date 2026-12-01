const L = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await L.open();
  const g = (fn, ...a) => page.evaluate(fn, ...a);
  // onTreeRowOpenChange は付けていないので、閉じた数で見る
  const closedN = async () => (await L.appState(page)).state.closedTreeRows.length;
  // I. 検索で閉じた中の部署へ。チームの責任者の名前で探す(閉じた中)
  // 責任者は重複するので、メモの「増員の申請中」で探す
  await L.clickCell(page, 'corp', 'name');
  await page.keyboard.press('Control+F');
  await page.waitForTimeout(300);
  console.log('検索バー', await g(() => !!document.querySelector('.ssg-find-bar')));
  await page.keyboard.type('zouin'.length ? '' : '');
  await page.keyboard.insertText('増員の申請中');
  await page.waitForTimeout(800);
  const memoRows = await g(() => window.__app.rows().filter((r) => r.memo.includes('増員の申請中')).map((r) => r.id));
  console.log('メモの当たる行', memoRows.length, memoRows.slice(0, 4));
  console.log('検索バーの文字', await g(() => document.querySelector('.ssg-find-bar')?.innerText.replace(/\s+/g, ' ')));
  const before = await closedN();
  const ac1 = await g(() => window.__app.grid().getActiveCell());
  console.log('I 1 件目へ移った? closed', before, 'active', JSON.stringify(ac1));
  const cur = async () => g(() => { const gr = window.__app.grid(); const ac = gr.getActiveCell(); const el = document.querySelector('.ssg-find-mark--current'); const row = el?.closest('.ssg-body-row'); return { ac, curKey: row?.getAttribute('data-row-key'), visible: el ? el.getBoundingClientRect().top : null }; });
  console.log('I 1 件目', JSON.stringify(await cur()));
  for (let i = 0; i < 3; i++) {
    await page.keyboard.press('Enter');
    await page.waitForTimeout(500);
    console.log(`I ${i + 2} 件目`, JSON.stringify(await cur()), 'closed', await closedN());
  }
  await L.check(page, 'I 検索の後');
  await L.shot(page, '16-find.png');
  await page.keyboard.press('Escape');
  await page.waitForTimeout(200);
  // J. Autocomplete で部署を探して revealRow
  await g(() => window.__app.grid().collapseAllTreeRows());
  await page.waitForTimeout(400);
  const ac = page.getByTestId('dept-search');
  await ac.click();
  await page.keyboard.insertText('製造本部 › 大阪工場 › 推進課 › D');
  await page.waitForTimeout(500);
  const opts = await g(() => [...document.querySelectorAll('[role="option"]')].map((e) => e.textContent));
  console.log('J 候補', opts.slice(0, 5));
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Enter');
  await page.waitForTimeout(800);
  const j = await g(() => { const gr = window.__app.grid(); return { ac: gr.getActiveCell(), view: gr.getViewRowIndex('mfg-d2-s5-t4'), focus: document.activeElement?.className, closed: gr.getState().closedTreeRows.filter((k) => ['corp', 'mfg', 'mfg-d2', 'mfg-d2-s5'].includes(k)) }; });
  console.log('J revealRow の後', JSON.stringify(j));
  const rowTop = await g(() => { const r = document.querySelector('.ssg-body-row[data-pane="center"][data-row-key="mfg-d2-s5-t4"]'); const s = document.querySelector('.ssg-scroll-container'); return r ? { top: r.getBoundingClientRect().top, sTop: s.getBoundingClientRect().top, sBottom: s.getBoundingClientRect().bottom } : null; });
  console.log('J 行の位置', JSON.stringify(rowTop));
  await L.check(page, 'J の後');
  await L.shot(page, '17-reveal.png');
  // K. キーボード: Alt+Shift+↑ で閉じる、↓ で開く(アクティブセルは木の列)
  await page.keyboard.press('Alt+Shift+ArrowUp');
  await page.waitForTimeout(400);
  console.log('K 末端で Alt+Shift+↑', JSON.stringify(await g(() => ({ ac: window.__app.grid().getActiveCell(), closed: window.__app.grid().getState().closedTreeRows.includes('mfg-d2-s5') }))));
  await page.keyboard.press('ArrowUp');
  await page.keyboard.press('ArrowUp');
  await page.keyboard.press('ArrowUp');
  await page.keyboard.press('ArrowUp');
  await page.waitForTimeout(200);
  const k2 = await g(() => window.__app.grid().getActiveCell());
  console.log('K 上へ 4 つ', JSON.stringify(k2));
  await page.keyboard.press('Alt+Shift+ArrowUp');
  await page.waitForTimeout(400);
  await L.check(page, 'K Alt+Shift+↑ の後');
  await page.keyboard.press('Alt+Shift+ArrowDown');
  await page.waitForTimeout(400);
  await L.check(page, 'K Alt+Shift+↓ の後');
  // 責任者の列で Alt+Shift+↑
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('Alt+Shift+ArrowUp');
  await page.waitForTimeout(400);
  console.log('K 責任者の列で Alt+Shift+↑ (閉じない想定)', JSON.stringify(await g(() => ({ ac: window.__app.grid().getActiveCell(), closed: window.__app.grid().getState().closedTreeRows.length }))));
  console.log(logs.join('\n'));
  await browser.close();
})();
