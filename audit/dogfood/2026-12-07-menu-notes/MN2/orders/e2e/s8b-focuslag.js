// measure: keydown(Shift+F2) -> dialog in DOM -> textarea focused
const L = require('./lib');
(async () => {
  const { browser, page } = await L.launch({});
  await L.gotoGrid(page, process.argv[2] || '/orders?fail=0');
  await page.evaluate(() => {
    window.__t = [];
    document.addEventListener('keydown', (e) => { if (e.key === 'F2') window.__t.push(['keydown', performance.now()]); }, true);
    new MutationObserver(() => { const d = document.querySelector('[role="dialog"]'); if (d && !window.__seen) { window.__seen = true; window.__t.push(['dialog', performance.now()]); } if (!d) window.__seen = false; }).observe(document.body, { childList: true, subtree: true });
    document.addEventListener('focusin', (e) => { if (e.target.classList?.contains('ssg-note-editor-input')) window.__t.push(['focus', performance.now()]); }, true);
    document.addEventListener('keydown', (e) => { if (/^[a-z]$/.test(e.key)) window.__t.push(['key:' + e.key + '@' + (document.activeElement?.className || '').slice(0, 20), performance.now()]); }, true);
  });
  const before = await L.rows(page);
  for (const rk of ['o-3', 'o-4', 'o-5', 'o-6', 'o-7', 'o-8']) {
    await page.evaluate(() => { window.__t = []; });
    await L.clickCell(page, rk, 'note');
    await page.keyboard.press('Shift+F2');
    for (const ch of 'abcdefghij') { await page.keyboard.press(ch); await page.waitForTimeout(8); }
    await page.waitForTimeout(300);
    const t = await page.evaluate(() => window.__t);
    const k0 = t.find((x) => x[0] === 'keydown')?.[1] ?? 0;
    console.log(rk, t.map(([n, v]) => `${n}+${(v - k0).toFixed(0)}`).join(' '), '| value', JSON.stringify(await page.evaluate(() => document.querySelector('.ssg-note-editor-input')?.value)));
    await page.keyboard.press('Escape');
    await page.waitForTimeout(300);
    const after = await L.rows(page);
    const ch = after.map((r, i) => [r, before[i]]).filter(([a, b]) => JSON.stringify(a) !== JSON.stringify(b)).map(([a, b]) => `${a.id}.note: ${JSON.stringify(b.note)} -> ${JSON.stringify(a.note)}`);
    console.log('   rows changed so far', JSON.stringify(ch), 'rowsChanges', await page.evaluate(() => window.__mn2.rowsChanges.length), 'notes', JSON.stringify(await page.evaluate(() => window.__mn2.notesChanges.map((c) => c.change.rowKey + ':' + c.change.note?.text))));
  }
  await browser.close();
})();
