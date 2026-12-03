// copyHeaders でコピー → このグリッドへすぐ貼る / 並べ替えの後に貼る
const L = require('./lib.cjs');
const url = process.argv[2] ?? 'http://localhost:5663/?rows=2000';
(async () => {
  const { browser, page, logs } = await L.open(url);
  const rowsAt = (ids, keys) => page.evaluate(([ids, keys]) => ids.map((id) => { const r = window.__rc3.rows().find((x) => x.id === id); return keys.map((k) => r[k]).join('/'); }), [ids, keys]);
  // 品名〜メーカー(B〜D)× 行 1〜2 をコピー
  await page.locator('[data-row-key="1"] [data-ssg-col-key="name"]').first().click();
  await page.evaluate(() => window.__rc3.handle().selectRange({ start: { row: 0, col: 1 }, end: { row: 1, col: 3 } }));
  await page.keyboard.press('Control+c'); await page.waitForTimeout(300);
  const clip = await L.readClipboard(page);
  console.log('TSV:', JSON.stringify(clip['text/plain']));
  // 行 11 の品名へ貼る
  await page.locator('[data-row-key="11"] [data-ssg-col-key="name"]').first().click();
  await page.keyboard.press('Control+v'); await page.waitForTimeout(400);
  console.log('paste right away → rows 11,12,13:', await rowsAt([11, 12, 13], ['name', 'category', 'maker']));
  // 並べ替えてから貼る
  await L.sortBy(page, '単価', 'asc');
  await page.locator('[role=row][data-row-index="5"] [data-ssg-col-key="name"]').first().click();
  const keys = await page.evaluate(() => [5, 6, 7].map((i) => Number(document.querySelector(`[data-row-index="${i}"]`)?.getAttribute('data-row-key'))));
  await page.keyboard.press('Control+v'); await page.waitForTimeout(400);
  console.log('paste after sort → view rows 5..7', keys, await rowsAt(keys, ['name', 'category', 'maker']));
  const skipped = await page.evaluate(() => window.__rc3.handle().getChanges().rows.map((r) => `${r.rowKey}:${r.columnKeys}`).join(' '));
  console.log('changes', skipped);
  console.log(logs.filter((l) => !/vite|DevTools/.test(l)).join('\n'));
  await browser.close();
})();
