const { open, checkMarks, cell, SHOTS } = require('./lib.cjs');
const BASE = process.env.BASE ?? 'http://localhost:5622/';
const out = (...a) => console.log(...a);
(async () => {
  const mode = process.env.MODE ?? 'applyRows';
  const { browser, page, logs } = await open(BASE + `?auto=1&fail=0.2&latency=500,1500&group=1&mode=${mode}&overlay=1`);
  const ev = (fn, arg) => page.evaluate(fn, arg);
  // ほかの人が自分の見ている行もよく書くように
  await ev(() => { const s = window.__c2.server; s.patchPerTick = 200; s.otherCountRate = 0.5; });
  const ids = await ev(() => [...document.querySelectorAll('.ssg-body-row[data-row-key][data-pane="center"], .ssg-body-row[data-row-key]')].map(r => r.getAttribute('data-row-key')).filter((v, i, a) => a.indexOf(v) === i).slice(0, 14));
  let bad = 0; let saves = 0; let conflictsSeen = 0;
  const t0 = Date.now();
  let n = 0;
  while (Date.now() - t0 < 25000) {
    const id = ids[n % ids.length];
    const col = ['countQty', 'location', 'note'][n % 3];
    const c = await cell(page, id, col);
    if (await c.count()) {
      await c.click();
      if (col === 'note' || col === 'location') await page.keyboard.press('F2');
      await page.keyboard.type(col === 'countQty' ? String(n) : col === 'location' ? `L-${n}` : `メモ${n}`);
      await page.keyboard.press('Enter');
    }
    n++;
    if (n % 6 === 0) {
      if (await page.locator('.modal').count()) { conflictsSeen++; await page.getByRole('button', { name: 'すべて自分の値' }).click(); await page.getByRole('button', { name: '選んだとおりにする' }).click(); }
      const b = page.getByRole('button', { name: /保存\(\d+ 行\)/ });
      if (await b.count() && await b.isEnabled()) { await b.click(); saves++; }
    }
    await page.waitForTimeout(150);
    const m = await checkMarks(page, 'live ' + n);
    if (m.problemCount) { bad++; out(JSON.stringify(m)); }
  }
  await ev(() => window.__c2.server.stop());
  await page.waitForTimeout(2500);
  if (await page.locator('.modal').count()) { conflictsSeen++; await page.getByRole('button', { name: 'すべて自分の値' }).click(); await page.getByRole('button', { name: '選んだとおりにする' }).click(); await page.waitForTimeout(2000); }
  // 最後に全部保存して、サーバーとグリッドの値が同じか
  await ev(() => { window.__c2.server.failRate = 0; });
  for (let i = 0; i < 3; i++) {
    const b = page.getByRole('button', { name: /保存\(\d+ 行\)/ });
    if (await b.isEnabled()) { await b.click(); await page.waitForTimeout(2000); }
    if (await page.locator('.modal').count()) { conflictsSeen++; await page.getByRole('button', { name: 'すべて自分の値' }).click(); await page.getByRole('button', { name: '選んだとおりにする' }).click(); await page.waitForTimeout(2000); }
  }
  const final = await ev((ids) => {
    const g = window.__c2.grid(); const ch = g.getChanges();
    const diffs = [];
    // 画面の値(セルの文字)とサーバーの値
    for (const id of ids) {
      const srv = window.__c2.server.rows.get(id);
      for (const col of ['countQty', 'location', 'note']) {
        const el = document.querySelector(`.ssg-body-row[data-row-key="${id}"] .ssg-body-cell[data-ssg-col-key="${col}"]`);
        const shown = el?.textContent ?? '?';
        const sv = srv[col] == null ? '' : String(srv[col]);
        if (shown.replace(/,/g, '') !== sv) diffs.push(`${id}/${col} shown=${shown} server=${sv}`);
      }
    }
    return { unsaved: ch.rowCount, diffs };
  }, ids);
  out('edits', n, 'saves', saves, 'conflict dialogs', conflictsSeen, 'mark mismatches', bad);
  out('final', JSON.stringify(final));
  out('status', await page.getByTestId('status').innerText());
  if (logs.length) out('logs', logs.join('\n'));
  await browser.close();
})();
