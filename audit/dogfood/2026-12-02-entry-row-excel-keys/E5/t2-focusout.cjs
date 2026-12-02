// 下書きの間にフォーカスがグリッドの外へ出たとき行になるか(編集中 / 編集していない)
const { open, changes, rowsLen, lastRows } = require('./lib.cjs');
const q = process.argv[2] || '';
(async () => {
  const { browser, page, logs } = await open(q);
  const log = (...a) => console.log(a.map((x) => typeof x === 'string' ? x : JSON.stringify(x)).join(' '));
  const st = () => page.evaluate(() => document.querySelector('.ssg-body-row--new[data-pane=left]')?.getAttribute('data-ssg-new-row'));
  const ae = () => page.evaluate(() => document.activeElement?.id || document.activeElement?.className);
  // A: 編集中に件名の入力欄をクリック
  await page.click('#btn-add');
  await page.keyboard.type('a-1');
  log('A editing, state', await st(), 'rows', await rowsLen(page));
  await page.click('#subject');
  await page.waitForTimeout(300);
  log('A after click subject: state', await st(), 'rows', await rowsLen(page), 'focus', await ae());
  await page.waitForTimeout(1000);
  log('A +1s: state', await st(), 'rows', await rowsLen(page));
  // B: 編集していない下書きで件名をクリック
  await page.click('#btn-add');
  await page.waitForTimeout(100);
  log('B state', await st(), 'rows', await rowsLen(page));
  await page.keyboard.type('b-1');
  await page.keyboard.press('Tab');
  await page.waitForTimeout(100);
  log('B not editing, state', await st(), 'focus', await ae());
  await page.click('#subject');
  await page.waitForTimeout(300);
  log('B after click subject: state', await st(), 'rows', await rowsLen(page), 'focus', await ae(), (await lastRows(page, 1))[0].code);
  // C: 編集中に Tab キーでグリッドの外へ? (編集中の Tab は右へ) -> 空の入力行の最後の列の Tab は外へ
  // D: 編集中にページの余白(フォーカスを取らない所)をクリック
  await page.click('#btn-add');
  await page.keyboard.type('d-1');
  await page.mouse.click(700, 15); // h1 の右の余白
  await page.waitForTimeout(300);
  log('D after click blank: state', await st(), 'rows', await rowsLen(page), 'focus', await ae());
  console.log(logs.join('\n'));
  await browser.close();
})();
