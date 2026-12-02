// renderCell / getRowClassName が入力行・下書き・足した行・スクロールの後に正しい行の値を出すか
const { open, rowsLen } = require('./lib.cjs');
const { addLine } = require('./flowlib.cjs');
const q = process.argv[2] || '?rows=3000';
(async () => {
  const { browser, page, logs } = await open(q);
  const check = () => page.evaluate(() => {
    const byKey = new Map(window.__e5.rows().map((r) => [String(r.id), r]));
    const probs = []; let n = 0;
    for (const row of document.querySelectorAll('.ssg-body-row[data-pane=center]')) {
      const key = row.getAttribute('data-row-key'); const isNew = row.hasAttribute('data-ssg-new-row');
      const span = row.querySelector('[data-ssg-col-key=category] .cat');
      const large = row.classList.contains('row-large');
      n++;
      if (isNew && row.getAttribute('data-ssg-new-row') === 'empty') { if (span) probs.push(`empty input row has renderCell output (${span.outerHTML})`); if (large) probs.push('empty input row has row-large'); continue; }
      const data = byKey.get(key);
      if (!data && !isNew) { probs.push(`no data ${key}`); continue; }
      if (isNew) { if (span && span.getAttribute('data-render-key') !== key) probs.push(`draft span key ${span.getAttribute('data-render-key')} != ${key}`); continue; }
      const exp = String(data.category ?? '');
      if (!span) { probs.push(`${key}: no span`); continue; }
      if (span.textContent !== exp || span.getAttribute('data-cat') !== exp) probs.push(`${key}: span "${span.textContent}"/${span.getAttribute('data-cat')} expected "${exp}"`);
      if (span.getAttribute('data-render-key') !== key) probs.push(`${key}: render key ${span.getAttribute('data-render-key')}`);
      const expLarge = data.qty != null && data.unitPrice != null && data.qty * data.unitPrice >= 1e6;
      if (large !== expLarge) probs.push(`${key}: row-large ${large} expected ${expLarge}`);
    }
    return { n, probs: probs.slice(0, 8), count: probs.length };
  });
  console.log('initial', JSON.stringify(await check()));
  await page.click('#btn-add'); await page.waitForTimeout(150);
  console.log('empty input row visible', JSON.stringify(await check()));
  // 下書き: 区分を選ぶ・数量と単価で 100 万以上にする
  await page.keyboard.type('rc-1');
  for (let i = 0; i < 2; i++) await page.keyboard.press('Tab');
  await page.keyboard.type('100'); await page.keyboard.press('Tab'); await page.keyboard.type('20000'); await page.keyboard.press('Tab'); await page.keyboard.press('Tab');
  await page.keyboard.press('Enter'); await page.waitForTimeout(150);
  await page.keyboard.press('ArrowDown'); await page.keyboard.press('Enter'); await page.waitForTimeout(150); // 選択エディタで 2 つ目
  const draftView = await page.evaluate(() => { const r = document.querySelector('.ssg-body-row--new[data-pane=center]'); return { state: r.getAttribute('data-ssg-new-row'), key: r.getAttribute('data-row-key'), cls: r.className, cat: r.querySelector('[data-ssg-col-key=category]')?.innerHTML }; });
  console.log('draft', JSON.stringify(draftView));
  await page.keyboard.press('Tab'); await page.keyboard.press('Tab'); await page.waitForTimeout(200); // 最後の列で Tab
  console.log('after commit rows', await rowsLen(page), 'last', JSON.stringify(await page.evaluate(() => window.__e5.rows().at(-1))));
  console.log('after commit', JSON.stringify(await check()));
  for (const top of [0, 40000, 1e9, 70000, 1e9]) { await page.evaluate((t) => { document.querySelector('.ssg-scroll-container').scrollTop = t; }, top); await page.waitForTimeout(200); console.log('scroll', top, JSON.stringify(await check())); }
  // 足した行の区分を変えてから並べ替え
  await page.evaluate(() => window.__e5.grid().applyState({ sort: [{ columnKey: 'category', direction: 'asc' }] })); await page.waitForTimeout(250);
  for (const top of [0, 30000, 1e9]) { await page.evaluate((t) => { document.querySelector('.ssg-scroll-container').scrollTop = t; }, top); await page.waitForTimeout(200); console.log('sorted scroll', top, JSON.stringify(await check())); }
  if (logs.length) console.log(logs.map((l) => l.split('\n')[0].slice(0, 220)).join('\n'));
  await browser.close();
})();
