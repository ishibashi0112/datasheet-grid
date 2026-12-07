const { open, menuItems, rightClick, click, clickMenu, logSince, logLen, bar } = require('./common.cjs');
const diff = (a, b) => { const m = new Map(b.map((r) => [r.id, JSON.stringify(r)])); return a.filter((r) => m.get(r.id) !== JSON.stringify(r)).map((r) => r.id); };
(async () => {
  const R = async (page) => page.evaluate(() => window.__mn1.rows());
  for (const scenario of ['上に挿入', '上の行を削除', '並べ替え', '同じ値の行が来る']) {
    const { browser, page, consoleMsgs } = await open();
    const rows0 = await R(page);
    await click(page, 'part-2', 'memo');
    await page.keyboard.press('Control+x');
    await page.waitForTimeout(200);
    if (scenario === '上に挿入') { await rightClick(page, 'part-1', 'name'); await clickMenu(page, '上に行を挿入'); }
    if (scenario === '上の行を削除') { await rightClick(page, 'part-1', 'name'); await clickMenu(page, '行を削除'); }
    if (scenario === '並べ替え') { await rightClick(page, 'part-1', 'memo'); await clickMenu(page, '降順で並び替え'); await page.evaluate(() => window.__mn1.grid().scrollToTop()); await page.waitForTimeout(300); }
    if (scenario === '同じ値の行が来る') { // part-5 も「取引先変更予定」。part-2..4 を消すと index 1 に part-5 が来る
      await click(page, 'part-2', 'name'); await click(page, 'part-4', 'name', { shift: true }); await rightClick(page, 'part-3', 'name'); await clickMenu(page, '3 行を削除');
    }
    const cutMark = await page.evaluate(() => !!document.querySelector('.ssg-copy-range, [class*="copy-range"]'));
    const after1 = await R(page);
    const n = await logLen(page);
    // 見えている行のどこかへ貼る
    const vk = await require('./common.cjs').visibleRowKeys(page);
    const dest = vk[9];
    await click(page, dest, 'memo');
    await page.keyboard.press('Control+v');
    await page.waitForTimeout(300);
    const after2 = await R(page);
    const changed = diff(after2, after1);
    console.log(scenario, '点線', cutMark, '貼り先', dest, '書き換わった行', changed.map((id) => `${id}:${JSON.stringify(after1.find((r) => r.id === id)?.memo)}→${JSON.stringify(after2.find((r) => r.id === id)?.memo)}`));
    await browser.close();
  }
})();
