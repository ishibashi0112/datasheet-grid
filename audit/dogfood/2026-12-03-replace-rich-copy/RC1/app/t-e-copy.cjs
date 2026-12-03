// シナリオ E: 範囲をコピーして text/plain と text/html を読む
const h = require('./h.cjs');
const fs = require('fs');
(async () => {
  const { browser, page, logs } = await h.open({ colorScheme: process.env.SCHEME || 'light' });
  const tag = process.env.TAG || 'light';
  if (process.env.DARK) { await page.getByText('ダーク', { exact: true }).click(); await page.waitForTimeout(500); }
  const log = (...a) => console.log(a.map(x => typeof x === 'string' ? x : JSON.stringify(x)).join(' '));
  await h.clickCell(page, 'SO-26-00001', 'id');
  await h.clickCell(page, 'SO-26-00005', 'note', { modifiers: ['Shift'] });
  await page.keyboard.press('Control+c');
  await page.waitForTimeout(500);
  const clip = await h.readClip(page);
  log('types:', Object.keys(clip));
  fs.writeFileSync(__dirname + `/../copy-${tag}.html`, clip['text/html'] || '');
  fs.writeFileSync(__dirname + `/../copy-${tag}.tsv`, clip['text/plain'] || '');
  log('TSV:\n' + clip['text/plain']);
  await h.shot(page, `e-copy-${tag}`);
  log('logs:', logs);
  await browser.close();
})();
