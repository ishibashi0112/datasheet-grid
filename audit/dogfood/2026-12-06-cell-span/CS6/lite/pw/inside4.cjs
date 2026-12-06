const { chromium } = require('playwright');
const port = process.argv[2] || '5766';
(async () => {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 1100, height: 760 }, deviceScaleFactor: 2, permissions: ['clipboard-read', 'clipboard-write'] });
  const page = await ctx.newPage();
  await page.goto(`http://127.0.0.1:${port}/`);
  await page.waitForTimeout(800);
  const st = () => page.evaluate(() => ({ active: window.__grid.getActiveCell(), sel: JSON.stringify(window.__grid.getSelection().range), canUndo: window.__grid.canUndo?.(), bar: [...document.querySelectorAll('.ssg-root [class*="bar"] span, .ssg-root [class*="bar"] div')].map((e) => e.textContent).filter((t) => /^(セル|範囲) /.test(t)).slice(0, 2) }));
  const log = () => page.evaluate(() => window.__log.splice(0).filter((l) => l.name === 'onRowsChange').map((l) => l.data.changed.map((c) => `${c.id}:${c.date}`).join(',')));
  const cell = (r, c) => page.locator(`.ssg-body-row[data-row-key="${r}"] [data-ssg-col-key="${c}"]`).first();
  const clickAt = async (r, c) => { const b = await cell(r, c).boundingBox(); await page.mouse.click(b.x + b.width / 2, b.y + 15); await page.waitForTimeout(100); };
  const res = {};
  // 並べ替えの経路: 担当で並べ替え(結合なし)→ 2 行目の日付を押す → 並べ替えを外す
  await page.evaluate(() => window.__grid.applyState({ sort: [{ columnKey: 'staff', direction: 'asc' }] }));
  await page.waitForTimeout(300);
  const key2 = await page.evaluate(() => document.querySelectorAll('.ssg-body-row[data-pane="left"]')[1]?.getAttribute('data-row-key'));
  await clickAt(key2, 'date');
  res.sorted = { key2, ...(await st()) };
  await page.evaluate(() => window.__grid.applyState({ sort: [] }));
  await page.waitForTimeout(300);
  res.unsorted = { ...(await st()), spanOfRow: await page.evaluate(() => { const a = window.__grid.getActiveCell(); const rows = [...document.querySelectorAll('.ssg-body-row[data-pane="left"]')]; return rows[a.row]?.getAttribute('data-row-key'); }) };
  await page.locator('.ssg-root').first().screenshot({ path: 'shots-in/sort-path.png' });
  await page.evaluate(() => window.__grid.focus());
  await page.keyboard.press('Delete');
  await page.waitForTimeout(200);
  res.afterDelete = { log: await log(), ...(await st()) };
  await page.keyboard.press('Control+z');
  await page.waitForTimeout(200);
  res.afterUndo = { log: await log(), ...(await st()) };
  // 貼り付け
  await page.evaluate(() => navigator.clipboard.writeText('2026-12-31'));
  await page.keyboard.press('Control+v');
  await page.waitForTimeout(200);
  res.afterPaste = { log: await log(), skipped: await page.evaluate(() => window.__log.filter((l) => l.name === 'onPasteSkipped')), ...(await st()) };
  await browser.close();
  console.log(JSON.stringify(res, null, 1));
})();
