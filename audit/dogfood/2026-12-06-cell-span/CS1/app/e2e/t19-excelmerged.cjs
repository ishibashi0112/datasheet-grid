const { open, state, shot, clickCell, logSince, logLen } = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await open();
  const pr = (...a) => console.log(...a.map((x) => typeof x === 'string' ? x : JSON.stringify(x)));
  const skipped = (from) => page.evaluate((from) => window.__pasteSkipped.slice(from).map((p) => p.cells.length + ': ' + p.cells.slice(0, 3).map((c) => `${String(c.rowKey)}:${c.columnKey}:${c.reason}:${JSON.stringify(c.text)}`).join(' ')), from);
  // Excel で 3 行結合した「総務部」と、隣の列の 3 人の名前をコピーした形
  for (const [label, text, rk, ck] of [
    ['Excel の結合(値 + 空 2 行)を部署の結合へ', '総務部\n\n', 10, 'dept'],
    ['Excel の結合 2 列(部署 + 氏名)を 部署の結合へ', '総務部\t山田 一\n\t山田 二\n\t山田 三', 10, 'dept'],
    ['Excel の結合(値 + 空 2 行)を 在籍 5..12 の結合(checkbox)へ', 'FALSE\n\n', 6, 'active'],
    ['Excel の結合(値 + 空 2 行)をメモ(結合なし)へ', '要確認\n\n', 2, 'memo'],
  ]) {
    const n = await logLen(page); const s = await page.evaluate(() => window.__pasteSkipped.length);
    await page.evaluate((t) => navigator.clipboard.writeText(t), text);
    await clickCell(page, rk, ck);
    await page.keyboard.press('Control+v'); await page.waitForTimeout(400);
    const l = await logSince(page, n);
    pr(label, l.map((e) => ({ n: e.n, f: e.fields, first: e.ids[0], last: e.ids.at(-1), s: e.sample.slice(0, 2) })), 'skipped', await skipped(s));
    await page.keyboard.press('Control+z'); await page.waitForTimeout(300);
  }
  console.log('LOGS', logs.filter((l) => !l.includes('[vite]') && !l.includes('DevTools')).join('\n'));
  await browser.close();
})();
