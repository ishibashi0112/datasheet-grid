const L = require('./lib.cjs');
const waitIdle = async (page) => {
  // 時間分割の絞り込みが終わるまで(オーバーレイが消えるまで)
  for (let i = 0; i < 100; i++) {
    const busy = await page.evaluate(() => !!document.querySelector('.ssg-root [class*="filtering"], .ssg-root [class*="busy"], .ssg-root [aria-busy="true"]'));
    if (!busy) break;
    await page.waitForTimeout(100);
  }
  await L.settle(page, 200);
};
(async () => {
  const { browser, page, logs } = await L.open('?arrive=0');
  const input = page.getByPlaceholder('グローバルフィルター');
  await input.click();
  await page.keyboard.type('議事録', { delay: 120 });
  await page.waitForTimeout(5000);
  const r = await L.verify(page, {}, 'filter 議事録');
  console.log('bar', await page.evaluate(() => document.querySelector('.ssg-root').innerText.split('\n').slice(0, 6).join(' | ')));
  await L.shot(page, 'filter-gijiroku');
  // 絞り込み中に親を手で閉じる
  const firstKey = await page.evaluate(() => document.querySelectorAll('.ssg-body-row[data-pane="center"]')[0].dataset.rowKey);
  const tb = await L.toggleBox(page, firstKey);
  await page.mouse.click(tb.x, tb.y);
  await L.settle(page, 400);
  await L.verify(page, { filterClosed: [firstKey] }, 'filter + closed first');
  console.log('state closed during filter', await page.evaluate(() => window.__t2.grid().getState().closedTreeRows.length));
  // 絞り込みを外す
  await input.click();
  await page.keyboard.press('Control+A');
  await page.keyboard.press('Backspace');
  await waitIdle(page);
  await page.waitForTimeout(1500);
  await L.verify(page, {}, 'filter cleared');
  // 並べ替え(サイズ)— 見出しを Shift+クリック? まず見出しを押す
  const hdr = await page.evaluate(() => {
    const h = [...document.querySelectorAll('[role=columnheader]')].find((e) => e.textContent.trim().startsWith('サイズ'));
    const r = h.getBoundingClientRect();
    return { x: r.x + 30, y: r.y + r.height / 2 };
  });
  await page.mouse.click(hdr.x, hdr.y);
  await L.settle(page, 500);
  console.log('sort after click', JSON.stringify(await page.evaluate(() => window.__t2.grid().getState().sort)));
  await L.verify(page, {}, 'sort size (1)');
  await page.mouse.click(hdr.x, hdr.y);
  await L.settle(page, 500);
  console.log('sort after click2', JSON.stringify(await page.evaluate(() => window.__t2.grid().getState().sort)));
  await L.verify(page, {}, 'sort size (2)');
  await L.shot(page, 'sort-size');
  await page.click('[data-testid=expand-all]');
  await L.settle(page, 600);
  await L.verify(page, {}, 'sort size + expandAll');
  // スクロールして途中も
  await page.evaluate(() => window.__t2.grid().scrollToRow(120000, { align: 'center' }));
  await L.settle(page, 400);
  await L.verify(page, {}, 'sort size + expandAll @120000');
  console.log('LOGS\n' + logs.join('\n'));
  await browser.close();
})();
