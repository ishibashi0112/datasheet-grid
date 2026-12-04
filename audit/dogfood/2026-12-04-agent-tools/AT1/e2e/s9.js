const { open, ask } = require('./lib');
const show = (r) => {
  console.log('REPLY:', r.reply, r.dialog ? '(dialog)' : '');
  for (const t of r.tools) console.log('TOOL', t.name, JSON.stringify(t.input), '\n  =>', JSON.stringify(t.output).slice(0, 300));
};
(async () => {
  const { browser, page, logs } = await open();
  await ask(page, '在庫 10 以下の東京の品を少ない順に');
  const r = await ask(page, 'C-1234 へ移って');
  show(r);
  await page.waitForTimeout(500);
  const st = await page.evaluate(() => ({ active: window.__grid.getActiveCell(), counts: window.__grid.getRowCounts(), focus: document.activeElement?.className }));
  console.log(JSON.stringify(st));
  const vis = await page.evaluate(() => { const c = [...document.querySelectorAll('[role="gridcell"]')].find((e) => e.textContent === 'C-1234'); if (!c) return null; const b = c.getBoundingClientRect(); return { top: b.top, inView: b.top > 90 && b.bottom < 860 }; });
  console.log('C-1234 cell visible:', JSON.stringify(vis));
  await page.screenshot({ path: '../shots/s9-goto.png' });
  // 人がそのまま Enter で編集できるか(フォーカスはチャット欄にある)
  console.log('activeElement tag:', await page.evaluate(() => document.activeElement?.tagName + ' ' + (document.activeElement?.getAttribute('aria-label') ?? '')));
  console.log(logs.join('\n'));
  await browser.close();
})();
