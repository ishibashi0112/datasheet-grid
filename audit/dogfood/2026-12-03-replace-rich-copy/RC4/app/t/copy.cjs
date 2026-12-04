// 書式つきのコピー: 改行を含むセル・見出しの行・同じ表 / 別の表への貼り直し・HTML を貼った見た目
const { open, shot, activeInfo } = require('./lib.cjs');
const fs = require('fs');
const readClip = (page) => page.evaluate(async () => {
  const items = await navigator.clipboard.read();
  const out = {};
  for (const it of items) for (const t of it.types) out[t] = await (await it.getType(t)).text();
  return out;
});
(async () => {
  const theme = process.env.THEME;
  const { browser, page, logs } = await open({ query: '/?fail=0' + (theme ? '&theme=' + theme : '') });
  // 1 行目の説明に改行を入れる(Alt+Enter)
  await page.locator('.ssg-body-cell').first().click();
  await page.keyboard.press('Control+Home');
  for (let i = 0; i < 4; i++) await page.keyboard.press('ArrowRight');
  await page.keyboard.press('F2');
  await page.keyboard.press('End');
  await page.keyboard.press('Alt+Enter');
  await page.keyboard.type('2 行目は "引用" と\tタブ');
  await page.keyboard.press('Enter');
  await page.waitForTimeout(200);
  console.log('改行を入れた:', JSON.stringify(await page.evaluate(() => window.__app.rows()[0].description)));
  // A1(ID)から 3 行 × 全列
  await page.keyboard.press('Control+Home');
  await page.keyboard.press('Home');
  for (let i = 0; i < 2; i++) await page.keyboard.press('Shift+ArrowDown');
  await page.keyboard.press('Shift+End');
  await page.keyboard.press('Control+c');
  await page.waitForTimeout(400);
  const clip = await readClip(page);
  console.log('TSV:\n' + clip['text/plain']);
  fs.writeFileSync(__dirname + '/../../copy-3rows' + (theme ? '-' + theme : '') + '.html', clip['text/html'] || '');
  console.log('HTML の改行のセル:', (clip['text/html'] || '').match(/<td[^>]*>[^<]*決まり[\s\S]*?<\/td>/)?.[0]);
  // 同じ表へすぐ貼る(見出しの行を飛ばすか): 10 行目の A へ
  await page.keyboard.press('Control+Home');
  for (let i = 0; i < 9; i++) await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Control+v');
  await page.waitForTimeout(400);
  const l1 = await page.evaluate(() => window.__app.rowsChangeLog.at(-1));
  console.log('同じ表へ貼った:', l1.diffs.length, 'セル。行:', [...new Set(l1.diffs.map((d) => d.id))], '用語:', l1.diffs.filter((d) => d.key === 'term').map((d) => d.after));
  await page.keyboard.press('Control+z');
  await page.waitForTimeout(300);
  // 並べ替えた後に貼る(見え方が変わった後)
  // 別の表(ダイアログ)へ貼る
  await page.getByRole('button', { name: 'ダイアログで開く' }).click();
  await page.waitForTimeout(400);
  await page.locator('dialog .ssg-body-cell').nth(0).click();
  await page.keyboard.press('Control+Home');
  for (let i = 0; i < 19; i++) await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Control+v');
  await page.waitForTimeout(400);
  const l2 = await page.evaluate(() => window.__app.rowsChangeLog.at(-1));
  console.log('ダイアログの表へ貼った:', l2.source, l2.diffs.length, 'セル。', JSON.stringify(l2.diffs.slice(0, 8)));
  await page.keyboard.press('Control+z');
  await page.keyboard.press('Escape');
  await page.keyboard.press('Escape');
  await page.waitForTimeout(300);
  // HTML を contenteditable に貼った見た目
  const html = clip['text/html'];
  const p2 = await page.context().newPage();
  await p2.setContent(`<html><body style="font-family:sans-serif;padding:16px;background:#fff"><p>メールの本文(contenteditable)に貼った形:</p><div id="ed" contenteditable="true" style="border:1px dashed #999;min-height:100px;padding:8px"></div></body></html>`);
  await p2.evaluate(async () => {
    // 本物の Ctrl+V で貼るため、クリップボードの中身はそのまま
  });
  await p2.click('#ed');
  await p2.keyboard.press('Control+v');
  await p2.waitForTimeout(300);
  await p2.screenshot({ path: require('path').resolve(__dirname, '../../shots/09-pasted-html' + (theme ? '-' + theme : '') + '.png') });
  console.log('貼った HTML の要素:', await p2.evaluate(() => document.querySelector('#ed').innerHTML.slice(0, 300)));
  console.log(logs.filter((l) => !/vite|DevTools/.test(l)).join('\n'));
  await browser.close();
})();
