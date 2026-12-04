// コピー・貼り付け・フィルハンドルと削除の行
const { open, shot, sleep } = require('./lib.cjs');
const waitBar = (page, re) => page.waitForFunction((src) => new RegExp(src).test(document.querySelector('.ssg-bar-chip--diff')?.textContent ?? ''), re, { polling: 'raf', timeout: 60000 });
const cellOf = (page, key, col) => page.locator(`.ssg-body-row[data-row-key="${key}"] [data-ssg-col-key="${col}"]`);
(async () => {
  const { browser, page, logs } = await open({ query: '?initial=imported&deco=200' });
  await waitBar(page, '追加 4');
  await sleep(1000);
  await page.evaluate(() => window.__app.grid().scrollToRow(246, { align: 'start' }));
  await sleep(500);
  // 範囲 P000252〜P000256 の品番〜品名(間に削除の P000254)をドラッグで選んでコピー
  const a = await cellOf(page, 'P000252', 'name').boundingBox();
  const b = await cellOf(page, 'P000256', 'spec').boundingBox();
  await page.mouse.move(a.x + 10, a.y + 10); await page.mouse.down(); await page.mouse.move(b.x + 10, b.y + 10, { steps: 8 }); await page.mouse.up();
  await sleep(200);
  console.log('sel bar', await page.evaluate(() => [...document.querySelectorAll('.ssg-bar-chip')].slice(-4).map((c) => c.textContent).join(' | ')));
  await page.keyboard.press('Control+c');
  await sleep(500);
  const clip = await page.evaluate(() => navigator.clipboard.readText());
  console.log('copied:\n' + clip);
  // 貼り付け: 5 行の文字を P000252 の規格へ
  await page.evaluate(() => navigator.clipboard.writeText('A1\nA2\nA3\nA4\nA5'));
  await cellOf(page, 'P000252', 'spec').click();
  await page.keyboard.press('Control+v');
  await sleep(600);
  const written = await page.evaluate(() => window.__app.rows().filter((r) => /^A\d$/.test(r.spec)).map((r) => r.code + '=' + r.spec));
  console.log('pasted into', written.join(', '));
  const removedRowSpec = await page.evaluate(() => document.querySelector('.ssg-body-row--removed[data-row-key="P000254"] [data-ssg-col-key="spec"]')?.textContent);
  console.log('removed row spec shown', removedRowSpec);
  await shot(page, '13-paste');
  // フィルハンドル: P000253 の在庫数を下へ 3 セル(削除の行をまたぐ)
  await cellOf(page, 'P000253', 'stock').click();
  await sleep(200);
  const handle = page.locator('.ssg-fill-handle').first();
  const hb = await handle.boundingBox().catch(() => null);
  console.log('fill handle box', JSON.stringify(hb));
  if (hb) {
    const target = await cellOf(page, 'P000256', 'stock').boundingBox();
    await page.mouse.move(hb.x + hb.width / 2, hb.y + hb.height / 2); await page.mouse.down();
    await page.mouse.move(target.x + 20, target.y + target.height / 2, { steps: 10 }); await sleep(200);
    await shot(page, '13-fill-drag');
    await page.mouse.up();
    await sleep(600);
    const after = await page.evaluate(() => ['P000253', 'P000255', 'P000256', 'P000257'].map((k) => k + '=' + window.__app.rows().find((r) => r.code === k)?.stock));
    console.log('after fill', after.join(', '));
    await shot(page, '13-fill-after');
  }
  // Ctrl+A → Ctrl+C(10 万行)
  await cellOf(page, 'P000253', 'name').click();
  await page.keyboard.press('Control+a');
  await sleep(300);
  const t = Date.now();
  await page.keyboard.press('Control+c');
  let all = '';
  for (let i = 0; i < 100; i++) { all = await page.evaluate(() => navigator.clipboard.readText()); if (all.length > 100000) break; await sleep(100); }
  const lines = all.split(/\r?\n/).filter(Boolean);
  const removed = await page.evaluate(() => { const now = new Set(window.__app.rows().map((r) => r.code)); return window.__app.baseline().filter((r) => !now.has(r.code)).map((r) => r.code); });
  const first = new Set(lines.map((l) => l.split('\t')[0]));
  console.log('copy all: ms~', Date.now() - t, 'lines', lines.length, 'removed codes in clipboard', removed.filter((c) => first.has(c)).length, 'first line', lines[0]);
  console.log(logs.filter((l) => !/DevTools/.test(l)).join('\n'));
  await browser.close();
})();
