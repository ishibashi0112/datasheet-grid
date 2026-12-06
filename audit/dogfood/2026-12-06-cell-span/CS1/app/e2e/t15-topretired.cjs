const { open, state, shot, clickCell, logSince, logLen } = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await open();
  const pr = (...a) => console.log(...a.map((x) => typeof x === 'string' ? x : JSON.stringify(x)));
  const firsts = await page.evaluate(() => { const rows = window.__rows(); const out = []; rows.forEach((r, i) => { const p = rows[i - 1]; if (!p || p.dept !== r.dept || p.team !== r.team) out.push({ id: r.id, dept: r.dept, team: r.team, active: r.active }); }); return out.filter((x) => !x.active); });
  pr('teams whose first row is retired', firsts);
  // 退職者が先頭になるよう、入社日で並べ替え?代わりに全体フィルター「兼務あり」で探す
  if (firsts.length) {
    const f = firsts[0];
    await clickCell(page, f.id, 'team');
    pr('sel', await state(page));
    const cls = await page.evaluate((id) => document.querySelector(`.ssg-body-row[data-row-key="${id}"] [data-ssg-col-key=team]`)?.className, f.id);
    pr('cls', cls);
    let n = await logLen(page);
    await page.keyboard.press('Enter'); await page.waitForTimeout(200);
    pr('editor open?', await page.evaluate(() => document.activeElement.tagName));
    await page.keyboard.press('Escape');
    await page.keyboard.press('Delete'); await page.waitForTimeout(300);
    pr('Delete', (await logSince(page, n)).map((e) => ({ n: e.n, ids: e.ids })));
    await page.evaluate((t) => navigator.clipboard.writeText(t), '新チーム');
    await page.keyboard.press('Control+v'); await page.waitForTimeout(300);
    pr('paste', (await logSince(page, n)).map((e) => ({ n: e.n, ids: e.ids.length })), await page.evaluate(() => window.__pasteSkipped.map((p) => p.cells.length)));
  }
  console.log('LOGS', logs.filter((l) => !l.includes('[vite]') && !l.includes('DevTools')).join('\n'));
  await browser.close();
})();
