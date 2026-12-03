// 範囲をコピーして、別のページ(contenteditable)に貼った見た目
const L = require('./lib.cjs');
const fs = require('fs'); const path = require('path');
const base = process.argv[2] ?? 'http://localhost:5663/';
const dark = process.argv[3] === 'dark';
(async () => {
  const { browser, context, page, logs } = await L.open(base + '?rows=2000', { dsf: 1 });
  if (dark) { await page.locator('label', { hasText: 'ダーク' }).click(); await page.waitForTimeout(300); }
  // 品名〜状態の 8 行
  const a = await page.locator('[data-row-key="1"] [data-ssg-col-key="name"]').first().boundingBox();
  await page.mouse.click(a.x + 10, a.y + 10);
  await page.evaluate(() => window.__rc3.handle().selectRange({ start: { row: 0, col: 1 }, end: { row: 7, col: 11 } }));
  await page.waitForTimeout(200);
  console.log('range', await page.evaluate(() => document.querySelector('.ssg-bar--bottom')?.textContent?.match(/範囲 \S+/)?.[0]));
  await page.keyboard.press('Control+c');
  await page.waitForTimeout(500);
  const clip = await L.readClipboard(page);
  fs.writeFileSync(path.join(__dirname, `clip-small-${dark ? 'dark' : 'light'}.html`), clip['text/html'] ?? '');
  fs.writeFileSync(path.join(__dirname, `clip-small-${dark ? 'dark' : 'light'}.tsv`), clip['text/plain'] ?? '');
  console.log('types', Object.keys(clip));
  await L.shot(page, `15-grid-${dark ? 'dark' : 'light'}`);
  const p2 = await context.newPage();
  await p2.goto(base + 'paste.html');
  await p2.locator('#box').click();
  await p2.keyboard.press('Control+v');
  await p2.waitForTimeout(400);
  await p2.screenshot({ path: path.join(L.SHOTS, `15-pasted-${dark ? 'dark' : 'light'}.png`) });
  console.log('pasted html head', (await p2.locator('#box').innerHTML()).slice(0, 300));
  console.log(logs.filter((l) => !/vite|DevTools/.test(l)).join('\n'));
  await browser.close();
})();
