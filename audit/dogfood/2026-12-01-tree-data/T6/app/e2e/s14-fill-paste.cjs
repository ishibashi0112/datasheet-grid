// 14. 親と部下にまたがる範囲へ上司を貼る・フィルハンドルで上司を下へ埋める・部長まで表示
const { launch, checkTree, shot, cellBox } = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await launch({ query: '?initial=off&depth=all' });
  const p = await page.evaluate(() => {
    const rows = window.__rows;
    const S1 = rows.filter((r) => r.title === '課長')[0];
    const L1 = rows.find((r) => r.managerId === S1.id && r.title === '係長');
    const X = rows.filter((r) => r.title === '課長')[10];
    const Y = rows.filter((r) => r.title === '係長')[40];
    return { S1, L1, X, Y };
  });
  await page.evaluate((k) => window.__grid.scrollToRow(window.__grid.getViewRowIndex(k), { align: 'start' }), p.L1.id);
  await page.waitForTimeout(300);
  const range = await page.evaluate((k) => {
    const i = window.__grid.getViewRowIndex(k);
    return [0, 1, 2].map((d) => document.querySelector(`.ssg-body-row[data-pane="center"][data-row-index="${i + d}"]`).getAttribute('data-row-key'));
  }, p.L1.id);
  console.log('貼る 3 行(L1 と部下 2 人):', range.join(','));
  // L1 → X、部下 2 人 → Y
  await page.evaluate((t) => navigator.clipboard.writeText(t), `${p.X.id}\n${p.Y.id}\n${p.Y.id}\n`);
  const b = await cellBox(page, p.L1.id, 'managerId');
  await page.mouse.click(b.x + 30, b.y + b.height / 2);
  await page.keyboard.press('Control+v');
  await page.waitForTimeout(500);
  const after = await page.evaluate((range) => range.map((k) => `${k}:${window.__rows.find((r) => r.id === k).managerId}`), range);
  console.log('貼った後:', after.join(', '), '期待', `${range[0]}:${p.X.id}, ${range[1]}:${p.Y.id}, ${range[2]}:${p.Y.id}`);
  await checkTree(page, '親と部下にまたがって貼る');
  await page.keyboard.press('Control+z');
  await page.waitForTimeout(400);
  console.log('元に戻す:', JSON.stringify(await page.evaluate((range) => range.map((k) => window.__rows.find((r) => r.id === k).managerId), range)));
  await checkTree(page, '貼り付けを元に戻す');

  // フィルハンドル: 部下 A の上司のセルから下 4 行へ引く(A の上司 = L1。下の行も同じ L1 の部下なら変わらない)
  // → 別の係長の部下の先頭の行から、前の係長の最後の部下まで引いて、前の係長の部下を新しい上司へ
  await page.evaluate((k) => window.__grid.scrollToRow(window.__grid.getViewRowIndex(k), { align: 'start' }), p.L1.id);
  await page.waitForTimeout(300);
  // L1 の最後の部下の上司のセルを選ぶ → 上へ 3 行引く(同じ値でコピー)ではなく、次の係長の行の上司を上へ
  const info = await page.evaluate((k) => {
    const i = window.__grid.getViewRowIndex(k);
    const keyAt = (j) => document.querySelector(`.ssg-body-row[data-pane="center"][data-row-index="${j}"]`)?.getAttribute('data-row-key');
    return { i, k1: keyAt(i + 1), k2: keyAt(i + 2), k3: keyAt(i + 3) };
  }, p.L1.id);
  // 部下 k1 の上司を Y にしてから、k1 の上司のセルを下へ 2 行(k2, k3)フィル
  await page.evaluate(({ k, y }) => window.__grid.applyRows(window.__rows.map((r) => (r.id === k ? { ...r, managerId: y } : r))), { k: info.k1, y: p.Y.id });
  await page.waitForTimeout(400);
  // k1 は Y の下へ移った。Y のところへスクロールして k1 の上司のセルから下へ引く
  await page.evaluate((k) => window.__grid.scrollToRow(window.__grid.getViewRowIndex(k), { align: 'start' }), info.k1);
  await page.waitForTimeout(300);
  const below = await page.evaluate((k) => {
    const i = window.__grid.getViewRowIndex(k);
    const keyAt = (j) => document.querySelector(`.ssg-body-row[data-pane="center"][data-row-index="${j}"]`)?.getAttribute('data-row-key');
    return [keyAt(i + 1), keyAt(i + 2)];
  }, info.k1);
  const fb = await cellBox(page, info.k1, 'managerId');
  await page.mouse.click(fb.x + 30, fb.y + fb.height / 2);
  await page.waitForTimeout(200);
  const handle = await page.locator('.ssg-fill-handle').boundingBox();
  console.log('フィルハンドル:', JSON.stringify(handle), '下の 2 行', below.join(','), '上司', JSON.stringify(await page.evaluate((b) => b.map((k) => window.__rows.find((r) => r.id === k)?.managerId), below)));
  if (handle) {
    await page.mouse.move(handle.x + handle.width / 2, handle.y + handle.height / 2);
    await page.mouse.down();
    await page.mouse.move(handle.x + handle.width / 2, handle.y + 36 * 2 + 4, { steps: 8 });
    await page.waitForTimeout(200);
    await shot(page, 's14-fill-drag');
    await page.mouse.up();
    await page.waitForTimeout(500);
    console.log('フィル後:', JSON.stringify(await page.evaluate((b) => b.map((k) => `${k}:${window.__rows.find((r) => r.id === k)?.managerId}`), below)));
    await checkTree(page, 'フィルで上司を埋めた');
    await shot(page, 's14-fill-after');
  }
  // 部長まで表示(applyState で役職から計算)
  await page.getByRole('button', { name: '部長まで表示' }).click();
  await page.waitForTimeout(400);
  await checkTree(page, '部長まで表示');
  console.log('--- console');
  console.log(logs.join('\n'));
  await browser.close();
})();
