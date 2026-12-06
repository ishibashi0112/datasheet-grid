const { open, pt, state, shot, clickCell, logSince, logLen } = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await open();
  const pr = (...a) => console.log(...a.map((x) => typeof x === 'string' ? x : JSON.stringify(x)));
  const handle = () => page.evaluate(() => { const el = document.querySelector('[class*=fill-handle]'); if (!el) return null; const r = el.getBoundingClientRect(); return { cls: el.className, x: r.x + r.width / 2, y: r.y + r.height / 2, w: r.width, h: r.height }; });
  // 1: 在籍の結合(1..3)を選び、フィルハンドルを 5 行下へ
  await clickCell(page, 2, 'active');
  let hd = await handle(); pr('handle for active merge 1..3', hd);
  await shot(page, 't10-handle-merge');
  // 2: 部署の結合を選ぶと、ハンドルは結合の下端(画面の外)
  await clickCell(page, 10, 'dept');
  hd = await handle(); pr('handle for dept merge', hd);
  // 3: 氏名 3 行を選んでフィルハンドルを下へ 3 行(退職者の行 4 を含む)
  await clickCell(page, 2, 'role');
  hd = await handle(); pr('handle role 2', hd);
  let n = await logLen(page);
  const to = await pt(page, 6, 'role');
  await page.mouse.move(hd.x, hd.y); await page.mouse.down(); await page.mouse.move(hd.x, to.y, { steps: 10 }); await page.mouse.up(); await page.waitForTimeout(400);
  pr('fill role 2→3..6', (await logSince(page, n)).map((e) => ({ n: e.n, ids: e.ids, f: e.fields })));
  await page.keyboard.press('Control+z'); await page.waitForTimeout(300);
  // 4: 在籍の結合 1..3 から 4 行下へ(行 4 は退職者・行 5.. は別の結合)
  await clickCell(page, 2, 'active');
  hd = await handle();
  n = await logLen(page);
  const to2 = await pt(page, 7, 'active');
  await page.mouse.move(hd.x, hd.y); await page.mouse.down(); await page.mouse.move(hd.x, to2.y, { steps: 10 });
  await page.waitForTimeout(200); await shot(page, 't10-fill-dragging');
  await page.mouse.up(); await page.waitForTimeout(400);
  pr('fill active merge 1..3 → 7', (await logSince(page, n)).map((e) => ({ n: e.n, ids: e.ids, f: e.fields, s: e.sample })));
  pr('state after', await state(page));
  await shot(page, 't10-fill-after');
  await page.keyboard.press('Control+z'); await page.waitForTimeout(300);
  // 5: 開発部の結合の最後の 1 行が見える所で 部署の結合(人事部)へ下にフィル — チームの列で
  // チーム: 営業部 第四チーム(rows 120..159)を選び、2 行下(開発部の第一チームへ)にドラッグ
  const k = await page.evaluate(() => window.__rows().filter((r) => r.dept === '営業部').at(-1).id);
  await page.evaluate((k) => window.__grid.scrollToRow(window.__grid.getViewRowIndex(k), { align: 'center' }), k); await page.waitForTimeout(300);
  await clickCell(page, k, 'team');
  pr('sel team 4th', await state(page));
  hd = await handle(); pr('handle', hd);
  if (hd) {
    n = await logLen(page);
    const to3 = await pt(page, k + 2, 'team');
    await page.mouse.move(hd.x, hd.y); await page.mouse.down(); await page.mouse.move(hd.x, to3.y, { steps: 10 }); await page.mouse.up(); await page.waitForTimeout(400);
    pr('fill team merge → 2 rows into 開発部', (await logSince(page, n)).map((e) => ({ n: e.n, ids: e.ids, f: e.fields, s: e.sample })));
    await shot(page, 't10-fill-team');
  }
  console.log('LOGS', logs.filter((l) => !l.includes('[vite]') && !l.includes('DevTools')).join('\n'));
  await browser.close();
})();
