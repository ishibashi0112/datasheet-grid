const L = require('./lib.cjs');
const log = (...a) => console.log(...a);
(async () => {
  const { browser, page, logs } = await L.open({ query: process.env.Q || '' });
  const notes = async () => (await page.locator('.mantine-Notification-root').allInnerTexts()).map((t) => t.replace(/\n/g, ' | '));
  const server = (id) => page.evaluate((id) => window.__server.getServerRow(id), id);

  // a) 全体が失敗 → 印が残る
  await L.setMode(page, 'fail', 500);
  await L.typeInto(page, 'P-00005', 'price', '100');
  await L.typeInto(page, 'P-00006', 'stock', '1');
  await page.locator('[data-testid=save]').click();
  await page.waitForTimeout(900);
  await L.checkMarks(page, 'a) after fail');
  log('notes', await notes());
  await L.shot(page, '02a-fail');

  // b) 保存を待つ間に同じセル・別のセルを直す(成功)
  await L.setMode(page, 'ok', 1500);
  await L.typeJa(page, 'P-00010', 'name', '  クラフトテープ 新  '); // 前後の空白(サーバーが詰める)
  await page.locator('[data-testid=save]').click();
  await page.waitForTimeout(200);
  await L.typeJa(page, 'P-00010', 'name', 'クラフトテープ 再'); // 同じセル
  await L.typeInto(page, 'P-00011', 'stock', '7'); // 送っていない別の行
  await L.typeInto(page, 'P-00010', 'stock', '9'); // 送った行の別の列
  await page.waitForTimeout(1800);
  await L.checkMarks(page, 'b) after save-with-edits-during-wait');
  const c = await L.changes(page);
  log('b) changes', JSON.stringify(c.rows.map((r) => [r.k, r.cols, r.cols.map((k) => r.row[k]), r.cols.map((k) => r.original[k])])));
  log('b) cells P-00010 name / stock', await L.cellText(page, 'P-00010', 'name'), '/', await L.cellText(page, 'P-00010', 'stock'), ' P-00005 price', await L.cellText(page, 'P-00005', 'price'), ' P-00006 stock', await L.cellText(page, 'P-00006', 'stock'));
  log('b) server P-00010', JSON.stringify(await server('P-00010')));
  await L.shot(page, '02b-during-wait', { clip: { x: 0, y: 100, width: 1500, height: 560 } });
  await browser.close();
  console.log(logs.filter((l) => !l.includes('[vite]') && !l.includes('React DevTools')).join('\n'));
})();
