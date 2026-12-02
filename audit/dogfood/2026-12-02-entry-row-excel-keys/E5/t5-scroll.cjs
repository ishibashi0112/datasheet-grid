// 足した行・入力行・下書きが、スクロールの後も正しい行に付いているか(Solid 版は行の要素を使い回す)
const { open, changes, rowsLen } = require('./lib.cjs');
const { checkRendered } = require('./check.cjs');
const q = process.argv[2] || '';
const tag = (q.match(/mode=(\w+)/) || [, 'signal'])[1] + (process.env.DIST ? '-react' : '');
(async () => {
  const { browser, page, logs } = await open(q);
  const log = (...a) => console.log(a.map((x) => typeof x === 'string' ? x : JSON.stringify(x)).join(' '));
  const addLine = async (code, name, qty) => {
    await page.click('#btn-add');
    await page.keyboard.type(code);
    await page.keyboard.press('Tab');
    await page.keyboard.press('Enter');
    await page.keyboard.insertText(name);
    await page.keyboard.press('Tab');
    await page.keyboard.type(String(qty));
    await page.keyboard.press('Enter'); // 行にする
    await page.waitForTimeout(150);
  };
  await addLine('n-001', '追加の明細 1', 11);
  await addLine('n-002', '追加の明細 2', 12);
  await addLine('n-003', '追加の明細 3', 13);
  // 既存の行を 1 つ直す(セルの未保存)
  log('rows', await rowsLen(page), 'added', (await changes(page)).addedCount);
  // 下書きを作る(編集していない)
  await page.click('#btn-add');
  await page.keyboard.type('draft-x');
  await page.keyboard.press('Tab');
  await page.waitForTimeout(150);
  const draftKey = await page.evaluate(() => document.querySelector('.ssg-body-row--new')?.getAttribute('data-row-key'));
  log('draft key', draftKey, await checkRendered(page));
  await page.screenshot({ path: `shots/t5-${tag}-00-bottom.png` });
  const sc = '.ssg-scroll-container';
  const box = await page.locator(sc).boundingBox();
  await page.mouse.move(box.x + 400, box.y + 200);
  // 少しずつ上へ
  for (let i = 0; i < 15; i++) { await page.mouse.wheel(0, -60); await page.waitForTimeout(40); }
  await page.waitForTimeout(200);
  log('after small up', await checkRendered(page));
  for (let i = 0; i < 15; i++) { await page.mouse.wheel(0, 60); await page.waitForTimeout(40); }
  await page.waitForTimeout(200);
  log('after small down', await checkRendered(page));
  await page.screenshot({ path: `shots/t5-${tag}-01-small.png` });
  // 大きく上へ・中ほど・下へ
  for (const top of [0, 50000, 90000, 2000, 1e9]) {
    await page.evaluate(([s, t]) => { document.querySelector(s).scrollTop = t; }, [sc, top]);
    await page.waitForTimeout(250);
    log('scrollTop', top, await checkRendered(page));
  }
  // 細かく下へ戻る(使い回しが多い)
  for (let k = 0; k < 3; k++) {
    for (let i = 0; i < 20; i++) { await page.mouse.wheel(0, -37); await page.waitForTimeout(16); }
    for (let i = 0; i < 20; i++) { await page.mouse.wheel(0, 37); await page.waitForTimeout(16); }
  }
  await page.waitForTimeout(300);
  const draftNow = await page.evaluate(() => { const r = document.querySelector('.ssg-body-row--new[data-pane=left]'); return r && { key: r.getAttribute('data-row-key'), state: r.getAttribute('data-ssg-new-row'), code: r.querySelector('[data-ssg-col-key=code]')?.textContent }; });
  log('after jiggle', await checkRendered(page), 'draft', draftNow, 'same key', draftNow?.key === draftKey);
  await page.screenshot({ path: `shots/t5-${tag}-02-after.png` });
  // 下書きを行にして、もう一度スクロール
  await page.keyboard.press('Enter'); // 編集を始める(品名)
  await page.keyboard.insertText('下書きから');
  await page.keyboard.press('Enter');
  await page.waitForTimeout(200);
  log('after commit draft: rows', await rowsLen(page), 'added', (await changes(page)).added.map((a) => a.row.code));
  for (const top of [0, 1e9]) { await page.evaluate(([s, t]) => { document.querySelector(s).scrollTop = t; }, [sc, top]); await page.waitForTimeout(250); }
  log('final', await checkRendered(page));
  // ページの上の方の行を消してから(行の並びが変わる)スクロール
  await page.evaluate(() => { const g = window.__e5.grid(); const rows = window.__e5.rows(); g.applyRows(rows.filter((r, i) => i % 1000 !== 5)); });
  await page.waitForTimeout(200);
  for (const top of [0, 30000, 1e9]) { await page.evaluate(([s, t]) => { document.querySelector(s).scrollTop = t; }, [sc, top]); await page.waitForTimeout(250); log('after remove, top', top, await checkRendered(page)); }
  const c = await changes(page);
  log('changes', { added: c.addedCount, removed: c.removedCount, removedKeys: c.removed.map((r) => r.key) });
  await page.screenshot({ path: `shots/t5-${tag}-03-end.png` });
  console.log(logs.join('\n'));
  await browser.close();
})();
