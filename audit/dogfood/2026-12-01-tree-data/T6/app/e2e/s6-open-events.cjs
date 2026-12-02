// 6. onTreeRowOpenChange が呼ばれる操作 / 呼ばれない操作、initialState / applyState の closedTreeRows
const { launch, checkTree, shot, cellBox } = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await launch({ query: '?initial=off' }); // depth 2
  const L = () => page.evaluate(() => window.__openLog.length);
  const S = () => page.evaluate(() => window.__stateLog.length);
  const last = (n) => page.evaluate((n) => window.__openLog.slice(n), n);
  const p = await page.evaluate(() => {
    const rows = window.__rows;
    const D = rows.find((r) => r.title === '部長');
    const S1 = rows.find((r) => r.managerId === D.id);
    const L1 = rows.find((r) => r.managerId === S1.id);
    const leaf = rows.find((r) => r.managerId === L1.id);
    return { D, S1, L1, leaf };
  });
  const rec = async (label, fn) => {
    const a = await L();
    const s = await S();
    await fn();
    await page.waitForTimeout(400);
    const evs = await last(a);
    console.log(`${label}: onTreeRowOpenChange ${evs.length} 回 ${JSON.stringify(evs).slice(0, 160)} / onStateChange ${(await S()) - s} 回`);
  };
  // 印を押す
  await rec('印を押して開く(部長)', () => page.locator(`.ssg-body-row[data-row-key="${p.D.id}"] .ssg-tree-toggle`).click());
  // キー: 木の列のセルで Alt+Shift+↓ / ↑
  const b = await cellBox(page, p.S1.id, 'name');
  await page.mouse.click(b.x + b.width - 20, b.y + b.height / 2);
  await rec('Alt+Shift+↓(課長)', () => page.keyboard.press('Alt+Shift+ArrowDown'));
  await rec('Alt+Shift+↓ もう一度(開いている)', () => page.keyboard.press('Alt+Shift+ArrowDown'));
  await rec('Alt+Shift+↑(課長)', () => page.keyboard.press('Alt+Shift+ArrowUp'));
  // 木の列でない列で Alt+Shift+↓
  await page.keyboard.press('ArrowRight');
  await rec('Alt+Shift+↓(社員番号の列)', () => page.keyboard.press('Alt+Shift+ArrowDown'));
  await page.keyboard.press('ArrowLeft');
  // 左右の矢印で開閉する?
  await rec('→(木の列・閉じた課長)', () => page.keyboard.press('ArrowRight'));
  await page.keyboard.press('ArrowLeft');
  // setTreeRowOpen
  await rec('setTreeRowOpen(課長, true)', () => page.evaluate((k) => window.__grid.setTreeRowOpen(k, true), p.S1.id));
  await rec('setTreeRowOpen(課長, true) 同じ', () => page.evaluate((k) => window.__grid.setTreeRowOpen(k, true), p.S1.id));
  await rec('setTreeRowOpen(葉, false)', () => page.evaluate((k) => window.__grid.setTreeRowOpen(k, false), p.leaf.id));
  await rec('setTreeRowOpen(無いキー, true)', () => page.evaluate(() => window.__grid.setTreeRowOpen('NOPE', true)));
  // 葉で Alt+Shift+↑(親を閉じる? 親へ移る?)
  await rec('setTreeRowOpen(係長, true)', () => page.evaluate((k) => window.__grid.setTreeRowOpen(k, true), p.L1.id));
  const bl = await cellBox(page, p.leaf.id, 'name');
  await page.mouse.click(bl.x + bl.width - 20, bl.y + bl.height / 2);
  const before = await page.evaluate(() => window.__grid.getActiveCell());
  await rec('葉で Alt+Shift+↑', () => page.keyboard.press('Alt+Shift+ArrowUp'));
  console.log('  葉で Alt+Shift+↑ のアクティブセル', JSON.stringify(before), '→', JSON.stringify(await page.evaluate(() => window.__grid.getActiveCell())));
  // renderCell の ctx.tree.setOpen は、このアプリでは使っていないのでハンドルで代用できない → 別途
  // revealRow(閉じた中の深い行)
  await page.evaluate(() => window.__grid.collapseAllTreeRows());
  await page.waitForTimeout(300);
  await rec('revealRow(深い葉。社長から 5 段閉じている)', () => page.evaluate((k) => window.__grid.revealRow(k), p.leaf.id));
  await checkTree(page, 'revealRow の後');
  await rec('expandAllTreeRows', () => page.evaluate(() => window.__grid.expandAllTreeRows()));
  await rec('collapseAllTreeRows', () => page.evaluate(() => window.__grid.collapseAllTreeRows()));
  await rec('applyState({ closedTreeRows: [] })', () => page.evaluate(() => window.__grid.applyState({ closedTreeRows: [] })));
  // 検索の移動
  await page.evaluate(() => window.__grid.collapseAllTreeRows());
  await page.waitForTimeout(300);
  const nm = p.leaf.name;
  await rec(`検索(Ctrl+F)で「${p.leaf.employeeNo}」へ移る`, async () => {
    await page.locator('.ssg-body-row[data-pane="center"] [data-ssg-col-key="employeeNo"]').first().click();
    await page.keyboard.press('Control+f');
    await page.waitForTimeout(200);
    await page.keyboard.type(p.leaf.employeeNo);
    await page.waitForTimeout(600);
    await page.keyboard.press('Enter');
  });
  console.log('  検索の後のアクティブセル行', await page.evaluate(() => { const ac = window.__grid.getActiveCell(); return ac && document.querySelector(`.ssg-body-row[data-pane="center"][data-row-index="${ac.row}"]`)?.getAttribute('data-row-key'); }), '期待', p.leaf.id);
  await checkTree(page, '検索の移動の後');
  await shot(page, 's6-find');
  await page.keyboard.press('Escape');
  // 絞り込みで自動で開くとき
  await page.evaluate(() => window.__grid.collapseAllTreeRows());
  await page.waitForTimeout(300);
  await rec('全体フィルターで自動で開く', async () => {
    await page.getByPlaceholder('グローバルフィルター').fill(p.leaf.employeeNo);
    await page.waitForTimeout(800);
  });
  await page.getByPlaceholder('グローバルフィルター').fill('');
  await page.waitForTimeout(600);
  // 行の子を全部ほかへ移して、親が葉になったとき
  await page.evaluate(() => window.__grid.expandAllTreeRows());
  await page.waitForTimeout(300);
  await rec('係長の部下を全部ほかの係長へ(applyRows)', () =>
    page.evaluate((p) => {
      const other = window.__rows.find((r) => r.title === '係長' && r.id !== p.L1.id);
      window.__grid.applyRows(window.__rows.map((r) => (r.managerId === p.L1.id ? { ...r, managerId: other.id } : r)));
    }, p),
  );
  console.log('  葉になった係長は closedTreeRows に?', await page.evaluate((k) => (window.__grid.getState().closedTreeRows ?? []).includes(k), p.L1.id));
  // 葉になった係長を閉じておいてから(できない)元に戻す
  await rec('元に戻す(部下が戻る)', () => page.evaluate(() => window.__grid.undo()));
  console.log('  戻った係長は開いている?', await page.evaluate((k) => document.querySelector(`.ssg-body-row[data-pane="center"][data-row-key="${k}"]`)?.getAttribute('aria-expanded'), p.L1.id));

  // applyState: 無いキー・子の無い行のキー
  await rec('applyState({ closedTreeRows: [NOPE, 葉, 部長] })', () =>
    page.evaluate((p) => window.__grid.applyState({ closedTreeRows: ['NOPE', p.leaf.id, p.D.id] }), p),
  );
  const st = await page.evaluate(() => window.__grid.getState().closedTreeRows);
  console.log('  getState().closedTreeRows =', JSON.stringify(st));
  await checkTree(page, 'applyState(無いキー・葉・部長)');
  // 葉に子を足すと、その葉は閉じて始まる?
  await rec('葉に部下を足す(applyRows)', () =>
    page.evaluate((p) => {
      window.__grid.applyRows([...window.__rows, { ...p.leaf, id: 'X1', employeeNo: '999001', name: '追加 太郎', managerId: p.leaf.id }]);
    }, p),
  );
  console.log('  足した後: 葉だった行の aria-expanded', await page.evaluate((k) => { window.__grid.revealRow(k); return null; }, p.leaf.id), await page.evaluate((k) => document.querySelector(`.ssg-body-row[data-pane="center"][data-row-key="${k}"]`)?.getAttribute('aria-expanded'), p.leaf.id), 'X1 view', await page.evaluate(() => window.__grid.getViewRowIndex('X1')));
  // NOPE という行を足すと閉じて始まる?
  await rec('NOPE という行と子を足す', () =>
    page.evaluate((p) => {
      window.__grid.applyRows([...window.__rows, { ...p.leaf, id: 'NOPE', employeeNo: '999002', name: '新 部長', managerId: null }, { ...p.leaf, id: 'X2', employeeNo: '999003', name: '新 部下', managerId: 'NOPE' }]);
    }, p),
  );
  console.log('  NOPE の aria-expanded', await page.evaluate(() => { window.__grid.revealRow('NOPE'); return null; }), await page.evaluate(() => document.querySelector('.ssg-body-row[data-pane="center"][data-row-key="NOPE"]')?.getAttribute('aria-expanded')), 'X2 view', await page.evaluate(() => window.__grid.getViewRowIndex('X2')));
  console.log('  getState().closedTreeRows =', JSON.stringify(await page.evaluate(() => window.__grid.getState().closedTreeRows)));
  console.log('--- console');
  console.log(logs.join('\n'));
  await browser.close();
})();