// 「選んだ範囲だけ」
const L = require('./lib.cjs');
const url = process.argv[2] ?? 'http://localhost:5663/';
(async () => {
  const { browser, page, logs } = await L.open(url, { dsf: 2 });
  // メーカー列の行 2〜10 と規格列までを選ぶ(ドラッグ)
  const a = await page.locator('[data-row-key="2"] [data-ssg-col-key="maker"]').first().boundingBox();
  const b = await page.locator('[data-row-key="10"] [data-ssg-col-key="spec"]').first().boundingBox();
  await page.mouse.move(a.x + 20, a.y + 10); await page.mouse.down();
  await page.mouse.move(b.x + 20, b.y + 10, { steps: 8 }); await page.mouse.up();
  await page.keyboard.press('Control+h');
  await page.keyboard.type('(株)');
  await page.waitForTimeout(1500);
  console.log('count before scope', await page.locator('.ssg-find-bar-count').textContent());
  await page.locator('.ssg-find-bar label', { hasText: '選んだ範囲だけ' }).click();
  await page.waitForTimeout(600);
  console.log('count in scope', await page.locator('.ssg-find-bar-count').textContent(), '| focus', await page.evaluate(() => document.activeElement?.outerHTML.slice(0, 80)));
  await L.shot(page, '13-scope-on');
  const rep = page.locator('.ssg-find-bar input[aria-label="置換後の文字"]');
  await rep.click(); await page.keyboard.type('株式会社');
  // ↓ で順送り(範囲の中だけか)
  const search = page.locator('.ssg-find-bar input[aria-label="検索文字列"]');
  await search.click();
  const actives = [];
  for (let i = 0; i < 8; i++) { await page.keyboard.press('Enter'); await page.waitForTimeout(120); actives.push(await page.evaluate(() => document.querySelector('.ssg-bar--bottom')?.textContent?.match(/セル (\S+?)範囲/)?.[1])); }
  console.log('Enter cycle actives', actives.join(','));
  const r = await L.clickReplaceAll(page);
  console.log('replaceAll in scope', r);
  const d = await L.diffRows(page);
  console.log('changed', d.n, d.cells.map((c) => `${c.id}.${c.k}`).join(','));
  const exp = await page.evaluate(() => window.__rc3.initial.slice(1, 10).filter((r) => r.maker.includes('(株)')).map((r) => r.id).join(','));
  console.log('expected ids', exp);
  await L.shot(page, '13-scope-after');
  // 並べ替えで範囲が外れるか
  await L.sortBy(page, '単価', 'asc');
  await page.waitForTimeout(500);
  console.log('after sort: checkbox', await page.locator('.ssg-find-bar input[type=checkbox]').isChecked(), 'overlay', await page.locator('.ssg-find-scope-overlay').count(), 'count', await page.locator('.ssg-find-bar-count').textContent(), 'msg', await page.locator('.ssg-find-bar-message').textContent());
  await L.shot(page, '13-scope-after-sort');
  console.log(logs.filter((l) => !/vite|DevTools/.test(l)).join('\n'));
  await browser.close();
})();
