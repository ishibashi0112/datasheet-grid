const L = require('./lib.cjs');
(async () => {
  for (const follow of ['', 'row']) {
    const { browser, page, logs } = await L.open('?arrive=0' + (follow ? '&follow=' + follow : ''));
    // ホーム/見積(閉じている)の下の行(資料)をアクティブにしてから、見積を印で開く・閉じる
    const keys = await page.evaluate(() => [...document.querySelectorAll('.ssg-body-row[data-pane="center"]')].slice(0, 12).map((e) => e.dataset.rowKey));
    const mitsu = keys[1];
    const target = keys[5];
    await L.clickCell(page, target, 'owner');
    await L.settle(page, 200);
    const b = await L.activeInfo(page);
    const tb = await L.toggleBox(page, mitsu);
    await page.mouse.click(tb.x, tb.y);
    await L.settle(page, 400);
    const a1 = await L.activeInfo(page);
    const tb2 = await L.toggleBox(page, mitsu);
    await page.mouse.click(tb2.x, tb2.y);
    await L.settle(page, 400);
    const a2 = await L.activeInfo(page);
    // キーで開く(見積の行で Alt+Shift+↓)→ 下の行のアクティブは動かない。代わりに範囲選択で確かめる
    console.log(`follow=${follow || 'position'} target=${target} before=${b.key}@${b.ac.row} afterOpen=${a1.key}@${a1.ac && a1.ac.row} afterClose=${a2.key}@${a2.ac && a2.ac.row}`);
    console.log('  sel after open', JSON.stringify(a1.sel));
    await browser.close();
  }
})();
