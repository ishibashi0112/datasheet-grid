const L = require('./lib.cjs');
(async () => {
  for (const [follow, span] of [['', false], ['', true], ['row', false], ['row', true]]) {
    const { browser, page, logs } = await L.open('?arrive=0&fail=0' + (follow ? '&follow=' + follow : ''));
    const keys = await page.evaluate(() => [...document.querySelectorAll('.ssg-body-row[data-pane="center"]')].slice(0, 12).map((e) => e.dataset.rowKey));
    const mitsu = keys[1];
    const tb = await L.toggleBox(page, mitsu);
    await page.mouse.click(tb.x, tb.y);
    await L.settle(page, 400);
    const inside = await page.evaluate((m) => [...document.querySelectorAll('.ssg-body-row[data-pane="center"]')].filter((e) => window.__t2.rows().find((r) => r.id === e.dataset.rowKey)?.parentId === m).map((e) => e.dataset.rowKey), mitsu);
    // 見積の中のファイル(3 つ目)を押し、Shift で 6 つ目まで(span なら見積の外の行まで)
    await L.clickCell(page, inside[2], 'size');
    await L.settle(page, 150);
    const endKey = span ? keys[3] /* 見積の後のきょうだい(資料)になる位置は開いた後に変わる */ : inside[5];
    const endRowKey = span ? await page.evaluate((m) => { const rows = window.__t2.rows(); const home = rows.find((r) => r.id === m).parentId; const sibs = rows.filter((r) => r.parentId === home); return sibs[sibs.findIndex((s) => s.id === m) + 1].id; }, mitsu) : endKey;
    const eb = await L.rowBox(page, endRowKey, 'type');
    await page.keyboard.down('Shift');
    await page.mouse.click(eb.x + 20, eb.y + eb.h / 2);
    await page.keyboard.up('Shift');
    await L.settle(page, 200);
    const before = await L.activeInfo(page);
    await page.click('[data-testid=remote-delete]');
    await L.settle(page, 500);
    const after = await L.activeInfo(page);
    const v = await L.verify(page, {}, `delete follow=${follow || 'position'} span=${span}`);
    const bar = await page.evaluate(() => [...document.querySelectorAll('.ssg-root *')].filter((e) => e.children.length === 0 && /^(セル|範囲)/.test(e.textContent.trim())).map((e) => e.textContent.trim()).join(' '));
    console.log(`  before active=${before.key}@${before.ac.row} sel=${JSON.stringify(before.sel.range)} | after active=${after.key}@${after.ac && after.ac.row} sel=${JSON.stringify(after.sel && after.sel.range)} | bar: ${bar}`);
    console.log('  status:', await page.evaluate(() => document.querySelector('[data-testid=status]').textContent));
    await L.shot(page, `delete-${follow || 'position'}-${span ? 'span' : 'inside'}`);
    // Delete キーを押して(誤って)何が消えるか: 選択中のセルを消す操作
    if (logs.length) console.log('LOGS\n' + logs.join('\n'));
    await browser.close();
  }
})();
