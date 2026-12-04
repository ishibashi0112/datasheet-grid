// store 固有: baseline に store の配列をそのまま渡したとき / store を直接書き換えたとき
const fs = require('fs');
const { open, shot } = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await open(`http://localhost:5675/?presence=off&rows=store`);
  await page.evaluate(fs.readFileSync(__dirname + '/mydiff.js', 'utf8'));
  await page.evaluate(fs.readFileSync(__dirname + '/check.js', 'utf8'));
  const st = async (l) => { await page.waitForTimeout(300); console.log(l, JSON.stringify(await page.evaluate(() => { const d = window.__mydiff(); const c = window.__check(); const g = window.__app.grid.getChanges(); return { mine: { cells: d.cells, added: d.added, removed: d.removed }, grid: { cells: g.cellCount, added: g.addedCount, removed: g.removedCount }, problems: d.problems, dom: c.issues.slice(0, 3), bar: d.bar }; }))); };
  await st('initial');
  // 1) store を直接書き換える
  await page.evaluate(() => window.__app.mutateStore((s) => { s.rows[0].memo = '直接書いた'; }));
  await st('direct store mutation row0.memo');
  await page.evaluate(() => window.__app.mutateStore((s) => { s.rows.splice(1, 1); }));
  await st('direct splice row1');
  await page.evaluate(() => window.__app.mutateStore((s) => { s.rows.push({ id: 'X-1', date: '2026-12-31', slot: '早番 7:00-15:00', staff: '外部 太郎', store: '渋谷店', role: 'レジ', memo: '' }); }));
  await st('direct push');
  // 2) ガイドのとおり setBaseline(rows()) = store の配列をそのまま baseline に
  await page.evaluate(() => window.__app.setBaseline(window.__app.rawRows()));
  await st('baseline = store proxy array');
  await page.locator('.ssg-body-row[data-row-key="S-00003"] [data-ssg-col-key="memo"]').click();
  await page.keyboard.type('abc'); await page.keyboard.press('Enter');
  await st('edit after baseline=store proxy (expect 1 change)');
  const raw = await page.evaluate(() => ({ cur: window.__app.rawRows().find((r) => r.id === 'S-00003').memo, base: window.__app.baseline().find((r) => r.id === 'S-00003').memo }));
  console.log('S-00003 memo cur/base', raw);
  console.log(logs.filter((l) => !l.includes('[vite]') && !l.includes('HUGE_FAN_IN') && !l.includes('agent repair') && !l.includes('what it means') && !l.includes('deeper evidence')).join('\n').slice(0, 3000));
  await browser.close();
})();
