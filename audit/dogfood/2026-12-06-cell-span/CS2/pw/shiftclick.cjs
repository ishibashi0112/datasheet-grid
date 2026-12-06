const { open } = require('./lib.cjs');
const COLS = ['team', 'name', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun', 'note'];
(async () => {
  const path = process.argv[2] || '/';
  const { browser, page, logs } = await open(path);
  const where = async () => page.evaluate((COLS) => {
    const g = window.__grid;
    const ac = g.getActiveCell();
    const s = g.getSelection();
    const r = s.range ? `r${s.range.start.row + 1}${COLS[s.range.start.col]}:r${s.range.end.row + 1}${COLS[s.range.end.col]}` : JSON.stringify(s);
    return `active r${ac.row + 1} ${COLS[ac.col]}  range=${r}`;
  }, COLS);
  await page.mouse.click(210, 252);
  await page.keyboard.down('Shift'); await page.mouse.click(100, 324); await page.keyboard.up('Shift'); await page.waitForTimeout(80);
  console.log('shift+click r5 team ->', await where());
  await page.keyboard.down('Shift'); await page.mouse.click(210, 324); await page.keyboard.up('Shift'); await page.waitForTimeout(150);
  console.log('shift+click r5 name ->', await where());
  await page.screenshot({ path: `shots/04-shiftclick${path.replace(/\//g, '_')}.png`, clip: { x: 0, y: 120, width: 700, height: 400 } });
  await page.keyboard.type('X');
  await page.waitForTimeout(150);
  const ed = await page.evaluate(() => { const i = document.activeElement; const c = i?.closest('[data-row-key]'); return { tag: i?.tagName, val: i?.value, rect: i?.getBoundingClientRect().toJSON?.() }; });
  console.log('editor', JSON.stringify(ed));
  await page.keyboard.press('Enter');
  await page.waitForTimeout(200);
  const ch = await page.evaluate(() => window.__rowsChanges.map((c) => c.changed.map((r) => `${r.id}:${r.name}`)));
  console.log('rowsChanges', JSON.stringify(ch));
  await browser.close();
})();
