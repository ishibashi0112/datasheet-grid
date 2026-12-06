const { open, pt, state, shot, clickCell, logSince, logLen } = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await open();
  const pr = (...a) => console.log(...a.map((x) => typeof x === 'string' ? x : JSON.stringify(x)));
  // 氏名で並べ替え(見出しを押す)
  const h = await page.evaluate(() => { const r = document.querySelector('[role=columnheader][data-ssg-col-key="name"]').getBoundingClientRect(); return { x: r.x + 30, y: r.y + r.height / 2 }; });
  await page.keyboard.down('Shift'); await page.mouse.click(h.x, h.y); await page.keyboard.up('Shift'); await page.waitForTimeout(400);
  pr('sort state', await page.evaluate(() => window.__grid.getState().sort));
  await shot(page, 't08-sorted-name');
  // 今の並びで最初の部署の結合
  const view = await page.evaluate(() => { const g = window.__grid; const out = []; for (let i = 0; i < 30; i++) { const k = g.getRowKey(i); const r = window.__rows().find((x) => x.id === k); out.push(`${i}:${k}:${r.dept}:${r.team}:${r.name}:${r.active ? '' : '退'}`); } return out; });
  pr(view.join(' | '));
  const spans = await page.evaluate(() => [...document.querySelectorAll('.ssg-body-cell--spanned')].slice(0, 10).map((el) => `${el.getAttribute('data-ssg-col-key')}:${el.closest('[data-row-key]').getAttribute('data-row-key')}x${el.getAttribute('data-ssg-row-span')}`));
  pr('spans', spans.join(' '));
  // 最初の span の部署を直す
  const firstSpan = await page.evaluate(() => { const el = [...document.querySelectorAll('.ssg-body-cell--spanned[data-ssg-col-key=dept]')][0]; return el && { key: el.closest('[data-row-key]').getAttribute('data-row-key'), n: el.getAttribute('data-ssg-row-span') }; });
  pr('firstSpan', firstSpan);
  let n = await logLen(page);
  await clickCell(page, Number(firstSpan.key), 'dept');
  const st = await state(page);
  const expectIds = await page.evaluate((r) => { const g = window.__grid; const out = []; for (let i = r.start.row; i <= r.end.row; i++) out.push(g.getRowKey(i)); return out; }, st.sel.range);
  await page.keyboard.press('F2'); await page.keyboard.press('Control+a'); await page.keyboard.type('監査部'); await page.keyboard.press('Enter'); await page.waitForTimeout(300); await shot(page, 't08-sorted-after-edit');
  let l = await logSince(page, n);
  const retired = await page.evaluate((ids) => ids.filter((id) => !window.__rows().find((r) => r.id === id).active), expectIds);
  pr('edit after sort: expected', expectIds, 'retired', retired, 'written', l.map((e) => e.ids));
  await page.keyboard.press('Control+z'); await page.waitForTimeout(300);
  // 並べ替えを外して、全体フィルター「研修中」
  await page.keyboard.down('Shift'); await page.mouse.click(h.x, h.y); await page.waitForTimeout(200); await page.mouse.click(h.x, h.y); await page.keyboard.up('Shift'); await page.waitForTimeout(300);
  pr('sort state2', await page.evaluate(() => window.__grid.getState().sort));
  const gf = await page.$('input[placeholder="グローバルフィルター"]');
  await gf.click(); await page.keyboard.type('研修中'); await page.waitForTimeout(800);
  pr('filtered count', await page.evaluate(() => window.__grid.getRowCounts()));
  await shot(page, 't08-filtered');
  const view2 = await page.evaluate(() => { const g = window.__grid; const out = []; for (let i = 0; i < 14; i++) { const k = g.getRowKey(i); const r = window.__rows().find((x) => x.id === k); out.push(`${i}:${k}:${r.dept}:${r.team}:${r.active ? '' : '退'}`); } return out; });
  pr(view2.join(' | '));
  n = await logLen(page);
  const firstKey = await page.evaluate(() => window.__grid.getRowKey(0));
  await clickCell(page, firstKey, 'team');
  const st2 = await state(page);
  pr('focus after clicking cell', await page.evaluate(() => ({ tag: document.activeElement.tagName, cls: String(document.activeElement.className).slice(0, 50), ph: document.activeElement.placeholder })));
  const expect2 = await page.evaluate((r) => { const g = window.__grid; const out = []; for (let i = r.start.row; i <= r.end.row; i++) out.push(g.getRowKey(i)); return out; }, st2.sel.range);
  await page.keyboard.press('F2'); await page.keyboard.press('Control+a'); await page.keyboard.type('営業二課'); await page.keyboard.press('Enter'); await page.waitForTimeout(400);
  l = await logSince(page, n);
  pr('edit team after filter: sel', st2.sel.range, 'expected', expect2, 'written', l.map((e) => e.ids));
  const vis = await page.evaluate(() => window.__grid.getRowCounts());
  pr('counts after edit', vis);
  await shot(page, 't08-filtered-after-edit');
  console.log('LOGS', logs.filter((l) => !l.includes('[vite]') && !l.includes('DevTools')).join('\n'));
  await browser.close();
})();
