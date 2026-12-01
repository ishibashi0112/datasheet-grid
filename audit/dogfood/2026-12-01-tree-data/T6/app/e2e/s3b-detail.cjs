// 3b. 構造の壊れの詳しい確認: Delete の値 / 循環をどこで切るか / 貼り付けと元に戻す
const { launch, shot, cellBox } = require('./lib.cjs');
const mode = process.argv[2];
(async () => {
  const { browser, page, logs } = await launch({ query: '?initial=off&depth=all' });
  const p = await page.evaluate(() => {
    const rows = window.__rows;
    const S1 = rows.filter((r) => r.title === '課長')[0];
    const L1 = rows.find((r) => r.managerId === S1.id && r.title === '係長');
    const sub = rows.find((r) => r.managerId === L1.id);
    const D1 = rows.find((r) => r.id === S1.managerId);
    const idx = (r) => rows.indexOf(r);
    return { S1, L1, sub, D1, order: { S1: idx(S1), L1: idx(L1), sub: idx(sub), D1: idx(D1) } };
  });
  console.log('rows の順:', JSON.stringify(p.order), 'D1.no', p.D1.employeeNo, 'S1.no', p.S1.employeeNo);
  const mgr = (k) => page.evaluate((k) => JSON.stringify(window.__rows.find((r) => r.id === k).managerId), k);
  const view = (k) => page.evaluate((k) => window.__grid.getViewRowIndex(k), k);
  const lvl = async (k) => {
    await page.evaluate((k) => window.__grid.revealRow(k), k);
    await page.waitForTimeout(250);
    return page.evaluate((k) => document.querySelector(`.ssg-body-row[data-pane="center"][data-row-key="${k}"]`)?.getAttribute('aria-level'), k);
  };
  if (mode === 'delete') {
    await page.evaluate((k) => window.__grid.revealRow(k), p.D1.id);
    await page.waitForTimeout(300);
    const b = await cellBox(page, p.D1.id, 'managerId');
    await page.mouse.click(b.x + 40, b.y + b.height / 2);
    await page.keyboard.press('Delete');
    await page.waitForTimeout(400);
    console.log('Delete 後の managerId:', await mgr(p.D1.id), 'view', await view(p.D1.id), 'level', await lvl(p.D1.id));
    console.log('警告:', JSON.stringify(logs));
    await shot(page, 's3b-delete');
    // 上司なしにする(右クリックメニュー = null)と比べる
  } else if (mode === 'cycle') {
    // 循環の作り方を変えて、どこで切るかを見る: L1 の部下 sub の部下にはなれないので、D1(部長)の上司を sub に
    const set = async (rowKey, value) => {
      await page.evaluate(({ rowKey, value }) => {
        const g = window.__grid;
        g.applyRows(window.__rows.map((r) => (r.id === rowKey ? { ...r, managerId: value } : r)));
      }, { rowKey, value });
      await page.waitForTimeout(400);
    };
    await set(p.D1.id, p.sub.id); // D1 → sub → L1 → S1 → D1
    for (const k of [p.D1.id, p.S1.id, p.L1.id, p.sub.id]) console.log(`  ${k}: view ${await view(k)} level ${await lvl(k)}`);
    console.log('警告:', JSON.stringify(logs));
    await page.evaluate(() => window.__grid.undo());
    await page.waitForTimeout(300);
    // 別の行(rows で後ろの行)で循環を作る: sub の上司を... sub は葉なので、L1 の上司を sub に
    await set(p.L1.id, p.sub.id); // L1 → sub → L1
    for (const k of [p.S1.id, p.L1.id, p.sub.id]) console.log(`  ${k}: view ${await view(k)} level ${await lvl(k)}`);
    await shot(page, 's3b-cycle2');
  } else if (mode === 'paste') {
    // 2 つのセルへ続けて貼って、2 回戻す
    await page.evaluate((k) => window.__grid.revealRow(k), p.L1.id);
    await page.waitForTimeout(300);
    await page.evaluate(() => navigator.clipboard.writeText('E99999'));
    let b = await cellBox(page, p.L1.id, 'managerId');
    await page.mouse.click(b.x + 40, b.y + b.height / 2);
    await page.keyboard.press('Control+v');
    await page.waitForTimeout(400);
    console.log('1: L1', await mgr(p.L1.id), 'ac', JSON.stringify(await page.evaluate(() => window.__grid.getActiveCell())), 'L1 view', await view(p.L1.id));
    await page.evaluate(() => navigator.clipboard.writeText('E88888'));
    await page.evaluate((k) => window.__grid.revealRow(k), p.sub.id);
    await page.waitForTimeout(300);
    b = await cellBox(page, p.sub.id, 'managerId');
    console.log('sub のセル', JSON.stringify(b));
    await page.mouse.click(b.x + 40, b.y + b.height / 2);
    console.log('  押した後の ac', JSON.stringify(await page.evaluate(() => window.__grid.getActiveCell())), 'sub view', await view(p.sub.id));
    await page.keyboard.press('Control+v');
    await page.waitForTimeout(400);
    console.log('2: sub', await mgr(p.sub.id), 'L1', await mgr(p.L1.id));
    await page.keyboard.press('Control+z');
    await page.waitForTimeout(400);
    console.log('undo1: sub', await mgr(p.sub.id), 'L1', await mgr(p.L1.id));
    await page.keyboard.press('Control+z');
    await page.waitForTimeout(400);
    console.log('undo2: sub', await mgr(p.sub.id), 'L1', await mgr(p.L1.id));
    console.log('canUndo', await page.evaluate(() => window.__grid.canUndo()));
  }
  await browser.close();
})();