// 4. 社員を消す(3 通り)・足す・貼り付けで上司をまとめて変える
const { launch, checkTree, shot, cellBox } = require('./lib.cjs');
const mode = process.argv[2] || 'promote';
(async () => {
  const { browser, page, logs } = await launch({ query: '?initial=off&depth=all' + (process.argv[3] === 'row' ? '&follows=row' : '') });
  const p = await page.evaluate(() => {
    const rows = window.__rows;
    const S1 = rows.filter((r) => r.title === '課長')[0];
    const L1 = rows.find((r) => r.managerId === S1.id && r.title === '係長');
    const sub = rows.find((r) => r.managerId === L1.id);
    const D1 = rows.find((r) => r.id === S1.managerId);
    return { S1, L1, sub, D1 };
  });
  const view = (k) => page.evaluate((k) => window.__grid.getViewRowIndex(k), k);
  const info = () =>
    page.evaluate(() => {
      const g = window.__grid;
      const ac = g.getActiveCell();
      const el = ac && document.querySelector(`.ssg-body-row[data-pane="center"][data-row-index="${ac.row}"]`);
      return { ac, acKey: el?.getAttribute('data-row-key'), sel: g.getSelection(), rowSel: g.getSelectedRowKeys(), n: window.__rows.length };
    });
  if (mode === 'promote' || mode === 'cascade' || mode === 'orphan') {
    await page.selectOption('select[aria-label="削除の仕方"]', mode);
    // S1 を行選択し、アクティブセルを S1 の孫(sub)に置く
    await page.evaluate((k) => window.__grid.revealRow(k), p.S1.id);
    await page.waitForTimeout(300);
    await page.locator(`.ssg-body-row[data-pane="left"][data-row-key="${p.S1.id}"] .ssg-row-header-cell`).click();
    await page.evaluate((k) => window.__grid.scrollToRow(window.__grid.getViewRowIndex(k), { align: 'center' }), p.sub.id);
    await page.waitForTimeout(300);
    const b = await cellBox(page, p.sub.id, 'title');
    await page.mouse.click(b.x + 30, b.y + b.height / 2);
    await page.keyboard.press('Shift+ArrowDown');
    await page.keyboard.press('Shift+ArrowDown');
    console.log('消す前:', JSON.stringify(await info()), 'sub view', await view(p.sub.id), 'S1 view', await view(p.S1.id));
    const n0 = logs.length;
    await page.getByRole('button', { name: /選んだ社員を削除/ }).click();
    await page.waitForTimeout(500);
    console.log(`消した後(${mode}):`, JSON.stringify(await info()), 'sub view', await view(p.sub.id), 'L1 view', await view(p.L1.id));
    await checkTree(page, `S1 を消す(${mode})`);
    console.log('警告:', JSON.stringify(logs.slice(n0)));
    await shot(page, `s4-delete-${mode}`);
    await page.keyboard.press('Control+z').catch(() => {});
    // ボタンを押したのでフォーカスはグリッドの外。ハンドルで戻す
    await page.evaluate(() => window.__grid.undo());
    await page.waitForTimeout(400);
    console.log('元に戻した後:', JSON.stringify(await info()), 'S1 view', await view(p.S1.id));
    await checkTree(page, '元に戻す');
  } else if (mode === 'add') {
    // 葉(一般)の sub に部下を足す: sub が親になる
    await page.evaluate((k) => window.__grid.revealRow(k), p.sub.id);
    await page.waitForTimeout(300);
    const b = await cellBox(page, p.sub.id, 'title');
    await page.mouse.click(b.x + 30, b.y + b.height / 2);
    const s0 = await page.evaluate(() => window.__openLog.length);
    await page.getByRole('button', { name: '部下を追加' }).click();
    await page.waitForTimeout(600);
    const added = await page.evaluate(() => window.__rows[window.__rows.length - 1]);
    console.log('足した行:', added.id, added.managerId, 'view', await view(added.id), 'sub 開いている?', await page.evaluate((k) => !(window.__grid.getState().closedTreeRows ?? []).includes(k), p.sub.id));
    console.log('open log:', JSON.stringify(await page.evaluate((s0) => window.__openLog.slice(s0), s0)));
    await checkTree(page, '葉に部下を足した');
    await shot(page, 's4-add-leaf');
    // 閉じた親(L1)に部下を足す
    await page.evaluate((k) => window.__grid.setTreeRowOpen(k, false), p.L1.id);
    await page.waitForTimeout(300);
    await page.evaluate((k) => window.__grid.revealRow(k), p.L1.id);
    await page.waitForTimeout(300);
    const b2 = await cellBox(page, p.L1.id, 'title');
    await page.mouse.click(b2.x + 30, b2.y + b2.height / 2);
    const s1 = await page.evaluate(() => window.__openLog.length);
    await page.getByRole('button', { name: '部下を追加' }).click();
    await page.waitForTimeout(600);
    const added2 = await page.evaluate(() => window.__rows[window.__rows.length - 1]);
    console.log('閉じた L1 に足した行:', added2.id, 'view', await view(added2.id), 'open log', JSON.stringify(await page.evaluate((s) => window.__openLog.slice(s), s1)));
    await checkTree(page, '閉じた親に部下を足して revealRow');
    // 足した行の氏名を打つ
    const b3 = await cellBox(page, added2.id, 'name');
    await page.mouse.click(b3.x + b3.width - 30, b3.y + b3.height / 2);
    await page.keyboard.press('Enter');
    await page.waitForTimeout(200);
    const ed = await page.evaluate(() => {
      const input = document.querySelector('.ssg-root input:focus, .ssg-root textarea:focus');
      const cell = document.querySelector('.ssg-body-row[data-pane="center"] [data-ssg-col-key="name"].ssg-body-cell--editing, .ssg-body-cell--editing');
      return { input: input?.getBoundingClientRect().toJSON(), cls: input?.className };
    });
    console.log('エディタの位置:', JSON.stringify(ed), '木のセル', JSON.stringify(b3));
    await page.keyboard.press('Control+a');
    await page.keyboard.type('鈴木 新一');
    await shot(page, 's4-edit-name');
    await page.keyboard.press('Enter');
    await page.waitForTimeout(300);
    console.log('名前:', await page.evaluate((k) => window.__rows.find((r) => r.id === k).name, added2.id));
  } else if (mode === 'paste') {
    // L1 の部下 3 人の上司を、貼り付けでまとめて S2 の係長へ
    const t = await page.evaluate((p) => {
      const rows = window.__rows;
      const subs = rows.filter((r) => r.managerId === p.L1.id).slice(0, 3);
      const S2 = rows.filter((r) => r.title === '係長' && r.id !== p.L1.id)[5];
      return { subs: subs.map((s) => s.id), S2: S2.id };
    }, p);
    await page.evaluate((k) => window.__grid.scrollToRow(window.__grid.getViewRowIndex(k), { align: 'start' }), p.L1.id);
    await page.waitForTimeout(300);
    await page.evaluate((txt) => navigator.clipboard.writeText(txt), `${t.S2}\n${t.S2}\n${t.S2}\n`);
    const b = await cellBox(page, t.subs[0], 'managerId');
    await page.mouse.click(b.x + 30, b.y + b.height / 2);
    await page.keyboard.press('Control+v');
    await page.waitForTimeout(500);
    const after = await page.evaluate((t) => t.subs.map((k) => `${k}:${window.__rows.find((r) => r.id === k).managerId}:view${window.__grid.getViewRowIndex(k)}`), t);
    console.log('貼り付け後:', JSON.stringify(after), JSON.stringify(await info()));
    await checkTree(page, '上司の列へ 3 行貼り付け');
    await shot(page, 's4-paste');
    await page.keyboard.press('Control+z');
    await page.waitForTimeout(400);
    console.log('元に戻す:', JSON.stringify(await page.evaluate((t) => t.subs.map((k) => window.__rows.find((r) => r.id === k).managerId), t)), JSON.stringify(await info()));
    await checkTree(page, '貼り付けを元に戻す');
    await page.evaluate((k) => window.__grid.scrollToRow(window.__grid.getViewRowIndex(k), { align: 'start' }), p.L1.id);
    await page.waitForTimeout(300);
    // 親と子にまたがる範囲(L1 と部下)の役職を貼り付け
    await page.evaluate(() => navigator.clipboard.writeText('主任\n主任\n'));
    const b2 = await cellBox(page, p.L1.id, 'title');
    await page.mouse.click(b2.x + 30, b2.y + b2.height / 2);
    await page.keyboard.press('Control+v');
    await page.waitForTimeout(400);
    console.log('L1 と次の行の役職:', JSON.stringify(await page.evaluate((p) => {
      const g = window.__grid;
      const i = g.getViewRowIndex(p.L1.id);
      const k2 = document.querySelector(`.ssg-body-row[data-pane="center"][data-row-index="${i + 1}"]`)?.getAttribute('data-row-key');
      return [window.__rows.find((r) => r.id === p.L1.id).title, window.__rows.find((r) => r.id === k2)?.title, k2];
    }, p)));
    // 親の集計のセル(年収)へ貼り付け
    await page.evaluate(() => navigator.clipboard.writeText('999'));
    const b3 = await cellBox(page, p.L1.id, 'salary');
    const before = await page.evaluate((k) => window.__rows.find((r) => r.id === k).salary, p.L1.id);
    await page.mouse.click(b3.x + 30, b3.y + b3.height / 2);
    await page.keyboard.press('Control+v');
    await page.waitForTimeout(300);
    console.log('親の集計のセルへ貼り付け: 値', before, '→', await page.evaluate((k) => window.__rows.find((r) => r.id === k).salary, p.L1.id));
    await page.keyboard.press('Delete');
    await page.waitForTimeout(300);
    console.log('親の集計のセルで Delete:', await page.evaluate((k) => window.__rows.find((r) => r.id === k).salary, p.L1.id));
    await page.keyboard.press('Enter');
    await page.waitForTimeout(200);
    console.log('親の集計のセルで Enter: 編集中?', await page.evaluate(() => !!document.querySelector('.ssg-root input:focus')));
    await shot(page, 's4-agg-cell');
  }
  console.log('--- console');
  console.log(logs.join('\n'));
  await browser.close();
})();