const { open } = require('./lib.cjs');
const COLS = ['team', 'name', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun', 'note'];
(async () => {
  const { browser, page, logs } = await open('/', { clipboard: true });
  const where = async () => page.evaluate((COLS) => {
    const g = window.__grid; const ac = g.getActiveCell(); const s = g.getSelection();
    const r = s.range ? `r${s.range.start.row + 1}${COLS[s.range.start.col]}:r${s.range.end.row + 1}${COLS[s.range.end.col]}` : JSON.stringify(s);
    return `active r${ac?.row + 1} ${COLS[ac?.col]} range=${r}`;
  }, COLS);
  const rowsOf = (ids) => page.evaluate((ids) => { const d = window.__grid.getExportData({ includeRowKeys: true }); return ids.map((id) => { const i = d.rowKeys.indexOf(id); return id + ':' + JSON.stringify(d.rows[i]); }); }, ids);
  const changes = async () => page.evaluate(() => { const c = window.__rowsChanges; const out = c.map((x) => x.changed.map((r) => r.id)); window.__rowsChanges = []; return out; });
  const skipped = async () => page.evaluate(() => { const c = window.__pasteSkipped; const out = c.map((p) => p.cells.map((x) => `${x.rowKey}.${x.columnKey}="${x.text}" ${x.reason}`)); window.__pasteSkipped = []; return out; });
  const paste = async (text) => { await page.evaluate((t) => navigator.clipboard.writeText(t), text); await page.keyboard.press('Control+v'); await page.waitForTimeout(300); };
  const clip = async () => page.evaluate(() => navigator.clipboard.readText());

  console.log('P1: 1 週分を r7 Mon に貼る(Thu..Sun が結合)');
  console.log('  before', await rowsOf(['p007']));
  await page.mouse.click(330, 396);
  await paste('A\tB\tC\tD\tE\tF\tG');
  console.log('  changes', JSON.stringify(await changes()), 'skipped', JSON.stringify(await skipped()));
  console.log('  after', await rowsOf(['p007']), await where());
  await page.keyboard.press('Control+z'); await page.waitForTimeout(200); await changes();

  console.log('P2: 縦 3 つを Team の結合へ');
  await page.mouse.click(100, 300);
  await paste('X\nY\nZ');
  console.log('  changes', JSON.stringify(await changes()), 'skipped', JSON.stringify(await skipped()));
  console.log('  after', (await rowsOf(['p001', 'p002', 'p003', 'p009'])).map((s) => s.slice(0, 30)), await where());
  await page.keyboard.press('Control+z'); await page.waitForTimeout(200); await changes();

  console.log('P3: 縦 3 つ (同じ値) を Team の結合へ');
  await page.mouse.click(100, 300);
  await paste('Sales East\nSales East\nSales East');
  console.log('  changes', JSON.stringify(await changes()), 'skipped', JSON.stringify(await skipped()));

  console.log('P4: 2x2 を r6 Thu に (r6 Fri と r7 Thu の結合の左上にかかる)');
  await page.mouse.click(630, 360);
  await paste('a\tb\nc\td');
  console.log('  changes', JSON.stringify(await changes()), 'skipped', JSON.stringify(await skipped()));
  console.log('  after', await rowsOf(['p006', 'p007']), await where());
  await page.keyboard.press('Control+z'); await page.waitForTimeout(200); await changes();

  console.log('P5: Ctrl+C で r7 の Thu 結合をコピー');
  await page.mouse.click(800, 396);
  await page.keyboard.press('Control+c'); await page.waitForTimeout(200);
  console.log('  clipboard', JSON.stringify(await clip()));
  console.log('P5b: Ctrl+C で Team の結合(1〜9)');
  await page.mouse.click(100, 300);
  await page.keyboard.press('Control+c'); await page.waitForTimeout(200);
  console.log('  clipboard', JSON.stringify(await clip()));

  console.log('P6: Ctrl+X → Ctrl+V(r7 Trip を r3 Thu へ)');
  await page.mouse.click(800, 396);
  await page.keyboard.press('Control+x'); await page.waitForTimeout(200);
  console.log('  clipboard', JSON.stringify(await clip()));
  await page.mouse.click(630, 252);
  await page.keyboard.press('Control+v'); await page.waitForTimeout(300);
  console.log('  changes', JSON.stringify(await changes()), 'skipped', JSON.stringify(await skipped()));
  console.log('  after', await rowsOf(['p003', 'p007']), await where());
  await page.keyboard.press('Control+z'); await page.waitForTimeout(200);
  console.log('  undo', JSON.stringify(await changes()), await rowsOf(['p003', 'p007']));

  console.log('P7: Ctrl+X → Ctrl+V(Team の結合 Sales West を Note の r20 へ)');
  await page.mouse.click(100, 560);
  await page.keyboard.press('Control+x'); await page.waitForTimeout(200);
  console.log('  clipboard', JSON.stringify(await clip()));
  await page.mouse.click(1090, 180);
  await page.keyboard.press('Control+v'); await page.waitForTimeout(300);
  console.log('  changes', JSON.stringify(await changes()), 'skipped', JSON.stringify(await skipped()));
  console.log('  after', (await rowsOf(['p001', 'p007', 'p010', 'p016'])).map((s) => s.slice(0, 120)));
  console.log(logs.filter((l) => !l.includes('React DevTools') && !l.includes('HMR') && !l.includes('Fast Refresh')).join('\n'));
  await browser.close();
})();
