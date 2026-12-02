// 11. 上司の列に循環を止める validate(reject)を付けたとき
const { launch, checkTree, shot, cellBox } = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await launch({ query: '?initial=off&depth=all&validate=1' });
  const p = await page.evaluate(() => {
    const rows = window.__rows;
    const S1 = rows.filter((r) => r.title === '課長')[0];
    const L1 = rows.find((r) => r.managerId === S1.id && r.title === '係長');
    const sub = rows.find((r) => r.managerId === L1.id);
    return { S1, L1, sub };
  });
  await page.evaluate((k) => window.__grid.scrollToRow(window.__grid.getViewRowIndex(k), { align: 'start' }), p.S1.id);
  await page.waitForTimeout(300);
  // エディタで部下を選ぶ
  const b = await cellBox(page, p.S1.id, 'managerId');
  await page.mouse.click(b.x + 30, b.y + b.height / 2);
  await page.keyboard.type(p.sub.employeeNo);
  await page.waitForTimeout(400);
  await page.keyboard.press('Enter');
  await page.waitForTimeout(500);
  await shot(page, 's11-reject');
  const st = await page.evaluate((k) => ({
    mgr: window.__rows.find((r) => r.id === k).managerId,
    editing: !!document.querySelector('.ssg-cell-editor-input, [role="combobox"]'),
    msg: document.querySelector('.ssg-invalid-tooltip, [class*="invalid"], [role="alert"]')?.textContent,
    ac: window.__grid.getActiveCell(),
  }), p.S1.id);
  console.log('部下を上司に(Enter):', JSON.stringify(st));
  await page.keyboard.press('Escape');
  await page.waitForTimeout(300);
  // 貼り付けで循環 + いない ID
  await page.evaluate((t) => navigator.clipboard.writeText(t), `${p.sub.id}\nE99999\n`);
  await page.mouse.click(b.x + 30, b.y + b.height / 2);
  await page.keyboard.press('Control+v');
  await page.waitForTimeout(500);
  console.log('貼り付け後の S1 / 次の行:', await page.evaluate((k) => window.__rows.find((r) => r.id === k).managerId, p.S1.id), await page.evaluate((k) => window.__rows.find((r) => r.id === k).managerId, p.L1.id));
  console.log('ログ:', JSON.stringify(await page.evaluate(() => [...document.querySelectorAll('.log li')].map((l) => l.textContent).slice(0, 3))));
  await checkTree(page, '検査あり');
  console.log('--- console');
  console.log(logs.join('\n'));
  await browser.close();
})();
