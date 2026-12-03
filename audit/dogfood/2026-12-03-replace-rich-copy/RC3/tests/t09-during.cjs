// すべて置換の途中でセルを直す / 並べ替える / 絞り込む
const L = require('./lib.cjs');
const url = process.argv[2] ?? 'http://localhost:5663/';
const scenario = process.argv[3] ?? 'edit';
const throttle = Number(process.argv[4] ?? 4);
(async () => {
  const { browser, page, logs } = await L.open(url);
  const cdp = await page.context().newCDPSession(page);
  await L.openReplace(page, '(株)', '株式会社', '[data-row-key="1"] [data-ssg-col-key="name"]');
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: throttle });
  await page.evaluate(() => { window.__rc3.rowsChangeLog.length = 0; window.__raT0 = performance.now(); });
  await page.locator('.ssg-find-bar button', { hasText: 'すべて置換' }).click();
  const msgAtStart = await page.locator('.ssg-find-bar-message').textContent();
  console.log('msg right after click:', msgAtStart);
  if (scenario === 'edit') {
    // 行 5 のメーカー(「(株)山田製作所」)を打ち直す
    const cell = page.locator('[data-row-key="5"] [data-ssg-col-key="maker"]').first();
    await cell.dblclick();
    await page.keyboard.press('Control+a');
    await page.keyboard.type('手入力(株)テスト');
    await page.keyboard.press('Enter');
    // 行 7 の品名(当たり無し)も直す
    const c2 = page.locator('[data-row-key="7"] [data-ssg-col-key="name"]').first();
    await c2.click();
    await page.keyboard.type('品名を直した');
    await page.keyboard.press('Enter');
  } else if (scenario === 'sort') {
    await L.sortBy(page, '単価', 'desc');
  } else if (scenario === 'filter') {
    const gf = page.locator('.ssg-bar--top input');
    await gf.click(); await page.keyboard.type('ベトナム');
  } else if (scenario === 'query') {
    const s = page.locator('.ssg-find-bar input[aria-label="検索文字列"]');
    await s.click(); await page.keyboard.press('End'); await page.keyboard.press('Backspace');
  } else if (scenario === 'close') {
    await page.keyboard.press('Escape');
  }
  const tAct = await page.evaluate(() => performance.now() - window.__raT0);
  console.log('action done at', Math.round(tAct), 'ms; msg:', await page.locator('.ssg-find-bar-message').textContent().catch(() => '(bar closed)'));
  await page.waitForTimeout(8000);
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 });
  const msg = await page.locator('.ssg-find-bar-message').textContent().catch(() => '(bar closed)');
  const res = await page.evaluate(() => {
    const init = window.__rc3.initial; const byId = new Map(init.map((r) => [r.id, r])); const rows = window.__rc3.rows();
    let replaced = 0, left = 0; const other = [];
    for (const b of rows) { const a = byId.get(b.id); for (const k of Object.keys(a)) { if (a[k] === b[k]) continue; if (typeof a[k] === 'string' && a[k].includes('(株)') && b[k] === a[k].split('(株)').join('株式会社')) replaced++; else other.push([b.id, k, a[k], b[k]]); } if (b.maker.includes('(株)')) left++; }
    const ch = window.__rc3.handle().getChanges();
    return { replaced, left, other: other.slice(0, 10), log: window.__rc3.rowsChangeLog.map((l) => ({ t: Math.round(l.at - window.__raT0), changed: l.changed })), changes: [ch.rowCount, ch.cellCount], firstIds: rows.slice(0, 3).map((r) => r.id) };
  });
  console.log('final msg:', msg);
  console.log(JSON.stringify(res, null, 1));
  await L.shot(page, `09-during-${scenario}`);
  console.log(logs.filter((l) => !/vite|DevTools/.test(l)).join('\n'));
  await browser.close();
})();
