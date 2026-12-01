// 5c. 絞り込み中に閉じた → 外す → また絞ると、当たった行が閉じた中のまま?
const { launch, shot } = require('./lib.cjs');
const rc = (page) => page.evaluate(() => Number(document.querySelector('[role="treegrid"]').getAttribute('aria-rowcount')) - 1);
const bar = (page) => page.evaluate(() => document.querySelector('.ssg-bar-chip')?.textContent);
(async () => {
  const { browser, page, logs } = await launch({ query: '?initial=off&depth=all' });
  const g = page.getByPlaceholder('グローバルフィルター');
  const typeFilter = async (t) => { await g.fill(''); await page.waitForTimeout(300); await g.click(); await page.keyboard.type(t); await page.waitForTimeout(800); };
  await typeFilter('開発第二部一課');
  console.log('1) 絞る: 見える', await rc(page), await bar(page));
  // CEO(一番上)の印を押して閉じる(手で閉じる)
  const ceo = await page.evaluate(() => window.__rows.find((r) => r.title === '社長').id);
  await page.locator(`.ssg-body-row[data-row-key="${ceo}"] .ssg-tree-toggle`).click();
  await page.waitForTimeout(300);
  console.log('2) 社長を閉じた: 見える', await rc(page));
  await g.fill('');
  await page.waitForTimeout(800);
  console.log('3) 外す: 見える', await rc(page));
  await typeFilter('開発第二部一課');
  console.log('4) 同じ文字でまた絞る: 見える', await rc(page), await bar(page));
  await shot(page, 's5c-refilter-same');
  await typeFilter('営業第一部二課');
  console.log('5) 別の文字で絞る: 見える', await rc(page), await bar(page));
  await shot(page, 's5c-refilter-other');
  // 列フィルターでも同じか: 部署の set フィルターに切り替える代わりに、文字を 1 文字ずつ変える
  await typeFilter('佐藤');
  console.log('6) 「佐藤」で絞る: 見える', await rc(page), await bar(page));
  await page.reload();
  await page.waitForSelector('.ssg-tree-cell');
  await page.waitForTimeout(500);
  await typeFilter('佐藤');
  console.log('7) 読み直してから「佐藤」で絞る: 見える', await rc(page), await bar(page));
  console.log(logs.join('\n'));
  await browser.close();
})();
