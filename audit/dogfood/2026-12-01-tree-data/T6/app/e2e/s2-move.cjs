// 2. 上司を変えて社員(と部下)を別の上司の下へ移す。開閉・アクティブセル・選択・元に戻す。
const { launch, checkTree, shot, cellBox } = require('./lib.cjs');
const follows = process.argv[2] === 'row' ? '&follows=row' : '';
(async () => {
  const { browser, page, logs } = await launch({ query: `?initial=off&depth=all${follows}` });
  const pick = await page.evaluate(() => {
    const rows = window.__rows;
    const sections = rows.filter((r) => r.title === '課長');
    const S1 = sections[0];
    const S2 = sections.find((s) => s.department.slice(0, 4) !== S1.department.slice(0, 4));
    const L1 = rows.find((r) => r.managerId === S1.id && r.title === '係長');
    const sub = rows.find((r) => r.managerId === L1.id);
    const subs = rows.filter((r) => r.managerId === L1.id).length;
    return { S1, S2, L1, sub, subs };
  });
  console.log(`S1=${pick.S1.name}(${pick.S1.id}) S2=${pick.S2.name}(${pick.S2.id} ${pick.S2.employeeNo}) L1=${pick.L1.name}(${pick.L1.id}) 部下 ${pick.subs} 人 sub=${pick.sub.id}`);
  await page.evaluate((k) => window.__grid.revealRow(k), pick.L1.id);
  await page.waitForTimeout(400);
  // L1 の部下を 1 人と L1 を行選択(チェックボックス)
  const cbL1 = page.locator(`.ssg-body-row[data-pane="left"][data-row-key="${pick.L1.id}"] .ssg-row-header-cell`);
  const cbSub = page.locator(`.ssg-body-row[data-pane="left"][data-row-key="${pick.sub.id}"] .ssg-row-header-cell`);
  console.log('チェックボックス', await cbL1.count(), await cbSub.count());
  await cbL1.click();
  await cbSub.click();
  console.log('行選択:', JSON.stringify(await page.evaluate(() => window.__grid.getSelectedRowKeys())));
  // L1 を閉じる(印を押す)
  await page.locator(`.ssg-body-row[data-row-key="${pick.L1.id}"] .ssg-tree-toggle`).click();
  await page.waitForTimeout(300);
  await checkTree(page, 'L1 を閉じた');
  const s1Before = await page.locator(`.ssg-body-row[data-row-key="${pick.S1.id}"] [data-ssg-col-key="salary"]`).textContent();
  // L1 の上司のセルを選んで、検索できる選択エディタで S2 の社員番号を打つ
  const b = await cellBox(page, pick.L1.id, 'managerId');
  await page.mouse.click(b.x + 40, b.y + b.height / 2);
  const beforeIdx = await page.evaluate(() => window.__grid.getActiveCell());
  console.log('移す前のアクティブセル:', JSON.stringify(beforeIdx));
  await page.keyboard.type(pick.S2.employeeNo);
  await page.waitForTimeout(400);
  await shot(page, `s2-editor${follows ? '-row' : ''}`);
  const opts = await page.evaluate(() => [...document.querySelectorAll('[role="option"]')].slice(0, 3).map((o) => o.textContent));
  console.log('候補:', JSON.stringify(opts));
  await page.keyboard.press('Enter');
  await page.waitForTimeout(500);
  const after = await page.evaluate((p) => {
    const g = window.__grid;
    const r = window.__rows.find((x) => x.id === p.L1.id);
    const ac = g.getActiveCell();
    const el = ac && document.querySelector(`.ssg-body-row[data-pane="center"][data-row-index="${ac.row}"]`);
    return {
      managerId: r.managerId,
      L1view: g.getViewRowIndex(p.L1.id),
      ac,
      acRowKey: el?.getAttribute('data-row-key'),
      acRowName: window.__rows.find((x) => x.id === el?.getAttribute('data-row-key'))?.name,
      closed: (g.getState().closedTreeRows ?? []).includes(p.L1.id),
      selKeys: g.getSelectedRowKeys(),
      sel: g.getSelection(),
    };
  }, pick);
  console.log('移した後:', JSON.stringify(after));
  await checkTree(page, 'L1 を S2 の下へ移した');
  const s1After = await page.locator(`.ssg-body-row[data-row-key="${pick.S1.id}"] [data-ssg-col-key="salary"]`).textContent().catch(() => '(描いていない)');
  console.log(`S1 の年収の集計 ${s1Before} → ${s1After}`);
  await shot(page, `s2-after-move${follows ? '-row' : ''}`);
  await page.evaluate((k) => window.__grid.revealRow(k), pick.L1.id);
  await page.waitForTimeout(400);
  await checkTree(page, 'revealRow(L1)');
  const s2txt = await page.locator(`.ssg-body-row[data-row-key="${pick.S2.id}"] [data-ssg-col-key="salary"]`).textContent().catch(() => '(描いていない)');
  console.log('S2 の集計:', s2txt);
  await shot(page, `s2-reveal-L1${follows ? '-row' : ''}`);
  // 元に戻す
  await page.keyboard.press('Control+z');
  await page.waitForTimeout(500);
  const undo = await page.evaluate((p) => {
    const g = window.__grid;
    return {
      managerId: window.__rows.find((x) => x.id === p.L1.id).managerId,
      ac: g.getActiveCell(),
      L1view: g.getViewRowIndex(p.L1.id),
      closed: (g.getState().closedTreeRows ?? []).includes(p.L1.id),
      selKeys: g.getSelectedRowKeys(),
    };
  }, pick);
  console.log('元に戻した後:', JSON.stringify(undo));
  await checkTree(page, '元に戻す');
  await page.keyboard.press('Control+Shift+z');
  await page.waitForTimeout(500);
  console.log('やり直し後の上司:', await page.evaluate((p) => window.__rows.find((x) => x.id === p.L1.id).managerId, pick));
  await checkTree(page, 'やり直す');
  console.log('onTreeRowOpenChange:', JSON.stringify(await page.evaluate(() => window.__openLog)));
  console.log('--- console');
  console.log(logs.join('\n'));
  await browser.close();
})();