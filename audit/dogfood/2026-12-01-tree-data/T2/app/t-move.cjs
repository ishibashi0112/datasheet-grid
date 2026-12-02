const L = require('./lib.cjs');
const findKey = (page, name, parentName) => page.evaluate(([n, p]) => {
  const rows = window.__t2.rows();
  const byId = new Map(rows.map((r) => [r.id, r]));
  const r = rows.find((x) => x.name === n && (p === undefined || (x.parentId ? byId.get(x.parentId).name : null) === p));
  return r && r.id;
}, [name, parentName]);
const scrollTo = (page, key) => page.evaluate((k) => window.__t2.grid().scrollToRow(window.__t2.grid().getViewRowIndex(k), { align: 'center' }), key);
(async () => {
  const fail = process.argv[2] || '0';
  const follow = process.argv[3] || '';
  const { browser, page, logs } = await L.open(`?arrive=0&fail=${fail}${follow ? '&follow=' + follow : ''}`);
  const mitsu = await findKey(page, '見積', 'ホーム');
  // 見積を開き、その中の最初のサブフォルダも開く
  let tb = await L.toggleBox(page, mitsu);
  await page.mouse.click(tb.x, tb.y);
  await L.settle(page, 300);
  const sub = await page.evaluate((k) => {
    const rows = window.__t2.rows();
    const kids = rows.filter((r) => r.parentId === k && r.kind === 'folder' && rows.some((c) => c.parentId === r.id));
    return kids[0].id;
  }, mitsu);
  tb = await L.toggleBox(page, sub);
  await page.mouse.click(tb.x, tb.y);
  await L.settle(page, 300);
  const closedBefore = await page.evaluate(() => window.__t2.grid().getState().closedTreeRows.length);
  // 見積を選んで切り取り
  await scrollTo(page, mitsu);
  await L.settle(page, 200);
  await L.clickCell(page, mitsu, 'name');
  await L.settle(page, 200);
  await page.click('[data-testid=cut]');
  // 移動先: 共有ドライブ/4月
  const dest = await findKey(page, '4月', '共有ドライブ');
  await scrollTo(page, dest);
  await L.settle(page, 200);
  await L.clickCell(page, dest, 'name');
  await L.settle(page, 200);
  const beforeMove = await L.activeInfo(page);
  await page.click('[data-testid=move]');
  await L.settle(page, 300);
  const afterMove = await L.activeInfo(page);
  console.log('active before move', beforeMove.key, beforeMove.ac.row, 'after', afterMove.key, afterMove.ac && afterMove.ac.row);
  const st = await page.evaluate(([m, s, d]) => {
    const g = window.__t2.grid();
    return { mitsuView: g.getViewRowIndex(m), subView: g.getViewRowIndex(s), destOpen: document.querySelector(`.ssg-body-row[data-pane="center"][data-row-key="${d}"]`)?.getAttribute('aria-expanded'), closed: g.getState().closedTreeRows.length, closedHasMitsu: g.getState().closedTreeRows.includes(m), closedHasSub: g.getState().closedTreeRows.includes(s), closedHasDest: g.getState().closedTreeRows.includes(d) };
  }, [mitsu, sub, dest]);
  console.log('after move (optimistic)', JSON.stringify(st), 'closedBefore', closedBefore);
  await L.verify(page, {}, 'after move');
  if (st.mitsuView >= 0) {
    await scrollTo(page, mitsu);
    await L.settle(page, 300);
    await L.verify(page, {}, 'after move @mitsu');
    const lv = await page.evaluate((k) => document.querySelector(`.ssg-body-row[data-pane="center"][data-row-key="${k}"]`)?.getAttribute('aria-level'), mitsu);
    console.log('見積 aria-level now', lv);
    await L.shot(page, 'move-after-' + fail);
  } else {
    // 移動先が閉じているなら開いて見る
    await page.evaluate((k) => window.__t2.grid().revealRow(k), mitsu);
    await L.settle(page, 400);
    await L.verify(page, {}, 'after reveal moved');
    const info = await page.evaluate(([m, s]) => ({ mitsu: document.querySelector(`.ssg-body-row[data-pane="center"][data-row-key="${m}"]`)?.getAttribute('aria-expanded'), sub: document.querySelector(`.ssg-body-row[data-pane="center"][data-row-key="${s}"]`)?.getAttribute('aria-expanded'), lv: document.querySelector(`.ssg-body-row[data-pane="center"][data-row-key="${m}"]`)?.getAttribute('aria-level') }), [mitsu, sub]);
    console.log('moved folder open state after reveal', JSON.stringify(info));
    await L.shot(page, 'move-after-' + fail);
  }
  // サーバーの応答を待つ
  await page.waitForTimeout(1500);
  await L.settle(page, 200);
  const toasts = await page.evaluate(() => document.querySelector('[data-testid=toasts]').innerText);
  console.log('toasts:', toasts.replace(/\n/g, ' / '));
  const st2 = await page.evaluate(([m, s]) => {
    const g = window.__t2.grid();
    const r = window.__t2.rows().find((x) => x.id === m);
    return { parent: r.parentId, mitsuView: g.getViewRowIndex(m), subView: g.getViewRowIndex(s), closedHasMitsu: g.getState().closedTreeRows.includes(m), closedHasSub: g.getState().closedTreeRows.includes(s) };
  }, [mitsu, sub]);
  console.log('after server', JSON.stringify(st2));
  await L.verify(page, {}, 'after server');
  console.log('active now', JSON.stringify(await L.activeInfo(page)));
  console.log('LOGS\n' + logs.join('\n'));
  await browser.close();
})();
