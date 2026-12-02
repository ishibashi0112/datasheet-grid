// 3. 構造の壊れ: 循環・自分を上司に・いない上司の ID・上司を空に
const { launch, checkTree, shot, cellBox } = require('./lib.cjs');

async function setManagerByEditor(page, rowKey, targetNo) {
  await page.evaluate((k) => window.__grid.revealRow(k), rowKey);
  await page.waitForTimeout(300);
  const b = await cellBox(page, rowKey, 'managerId');
  await page.mouse.click(b.x + 40, b.y + b.height / 2);
  await page.keyboard.type(targetNo);
  await page.waitForTimeout(350);
  await page.keyboard.press('Enter');
  await page.waitForTimeout(500);
}

async function where(page, keys) {
  return page.evaluate((keys) => {
    const g = window.__grid;
    return keys.map((k) => {
      const v = g.getViewRowIndex(k);
      const el = document.querySelector(`.ssg-body-row[data-pane="center"][data-row-key="${k}"]`);
      return `${k}: view=${v} level=${el?.getAttribute('aria-level') ?? '(描いていない)'} setsize=${el?.getAttribute('aria-setsize') ?? '-'} expanded=${el?.getAttribute('aria-expanded')}`;
    });
  }, keys);
}

(async () => {
  const { browser, page, logs } = await launch({ query: '?initial=off&depth=all' });
  const p = await page.evaluate(() => {
    const rows = window.__rows;
    const S1 = rows.filter((r) => r.title === '課長')[0];
    const L1 = rows.find((r) => r.managerId === S1.id && r.title === '係長');
    const sub = rows.find((r) => r.managerId === L1.id);
    const D1 = rows.find((r) => r.id === S1.managerId); // 部長
    return { S1, L1, sub, D1 };
  });
  console.log(`S1=${p.S1.id} L1=${p.L1.id} sub=${p.sub.id}(${p.sub.employeeNo}) D1=${p.D1.id}`);

  // (a) 循環: S1 の上司を、S1 の孫(sub)にする
  const nLogs0 = logs.length;
  await setManagerByEditor(page, p.S1.id, p.sub.employeeNo);
  console.log('S1 の上司:', await page.evaluate((k) => window.__rows.find((r) => r.id === k).managerId, p.S1.id));
  console.log('(a) 循環の後:', (await where(page, [p.S1.id, p.L1.id, p.sub.id])).join(' | '));
  await checkTree(page, '(a) 循環 S1→sub→L1→S1');
  console.log('  警告:', JSON.stringify(logs.slice(nLogs0)));
  await page.evaluate((k) => window.__grid.revealRow(k), p.S1.id);
  await page.waitForTimeout(300);
  await shot(page, 's3-cycle');
  // 一番上へスクロールして並びを見る
  await page.evaluate(() => window.__grid.setScrollPosition({ top: 0 }));
  await page.waitForTimeout(300);
  const tops = await page.evaluate(() => [...document.querySelectorAll('.ssg-body-row[data-pane="center"][aria-level="1"]')].map((el) => `${el.getAttribute('data-row-index')}:${el.getAttribute('data-row-key')}`));
  console.log('一番上の行:', tops.join(', '));
  await shot(page, 's3-cycle-top');
  // 元に戻す
  await page.keyboard.press('Control+z');
  await page.waitForTimeout(400);
  await checkTree(page, '(a) 元に戻す');

  // (b) 自分を上司に
  const nLogs1 = logs.length;
  await setManagerByEditor(page, p.L1.id, p.L1.employeeNo);
  console.log('(b) 自分を上司:', (await where(page, [p.L1.id, p.sub.id])).join(' | '));
  await checkTree(page, '(b) 自分を上司に');
  console.log('  警告:', JSON.stringify(logs.slice(nLogs1)));
  await page.keyboard.press('Control+z');
  await page.waitForTimeout(400);

  // (c) いない上司の ID を貼り付ける
  const nLogs2 = logs.length;
  await page.evaluate((k) => window.__grid.revealRow(k), p.L1.id);
  await page.waitForTimeout(300);
  await page.evaluate(() => navigator.clipboard.writeText('E99999'));
  let b = await cellBox(page, p.L1.id, 'managerId');
  await page.mouse.click(b.x + 40, b.y + b.height / 2);
  await page.keyboard.press('Control+v');
  await page.waitForTimeout(500);
  console.log('(c) 貼り付け後の上司:', await page.evaluate((k) => window.__rows.find((r) => r.id === k).managerId, p.L1.id));
  console.log('(c) いない上司:', (await where(page, [p.L1.id, p.sub.id])).join(' | '));
  await checkTree(page, '(c) いない上司 E99999');
  console.log('  警告:', JSON.stringify(logs.slice(nLogs2)));
  await page.evaluate((k) => window.__grid.revealRow(k), p.L1.id);
  await page.waitForTimeout(300);
  await shot(page, 's3-unknown-manager');
  // 2 回目のいない上司(警告は 1 回だけ?)
  const nLogs3 = logs.length;
  b = await cellBox(page, p.sub.id, 'managerId').catch(() => null);
  if (b) {
    await page.mouse.click(b.x + 40, b.y + b.height / 2);
    await page.evaluate(() => navigator.clipboard.writeText('E88888'));
    await page.keyboard.press('Control+v');
    await page.waitForTimeout(500);
    console.log('(c2) 2 回目の警告:', JSON.stringify(logs.slice(nLogs3)));
    console.log('(c2) box', JSON.stringify(b), 'ac', JSON.stringify(await page.evaluate(() => window.__grid.getActiveCell())), 'changed:', JSON.stringify(await page.evaluate(() => window.__rows.filter((r) => r.managerId === 'E88888' || r.managerId === 'E99999').map((r) => r.id + ':' + r.managerId))));
    await checkTree(page, '(c2) もう 1 人いない上司');
    await page.keyboard.press('Control+z');
    await page.waitForTimeout(300);
  }
  await page.keyboard.press('Control+z');
  await page.waitForTimeout(400);
  console.log('(c) undo 後:', JSON.stringify(await page.evaluate(() => window.__rows.filter((r) => r.managerId === 'E88888' || r.managerId === 'E99999').map((r) => r.id + ':' + r.managerId))), 'canUndo', await page.evaluate(() => window.__grid.canUndo()));
  await checkTree(page, '(c) 元に戻す');

  // (d) 上司を空に(Delete)
  const nLogs4 = logs.length;
  await page.evaluate((k) => window.__grid.revealRow(k), p.D1.id);
  await page.waitForTimeout(300);
  b = await cellBox(page, p.D1.id, 'managerId');
  await page.mouse.click(b.x + 40, b.y + b.height / 2);
  await page.keyboard.press('Delete');
  await page.waitForTimeout(500);
  console.log('(d) 上司を空に:', await page.evaluate((k) => window.__rows.find((r) => r.id === k).managerId, p.D1.id), (await where(page, [p.D1.id, p.S1.id])).join(' | '));
  await checkTree(page, '(d) 上司を空に');
  console.log('  警告:', JSON.stringify(logs.slice(nLogs4)));
  console.log('アクティブセル:', JSON.stringify(await page.evaluate(() => window.__grid.getActiveCell())));
  await shot(page, 's3-empty-manager');
  console.log('--- console');
  console.log(logs.join('\n'));
  await browser.close();
})();