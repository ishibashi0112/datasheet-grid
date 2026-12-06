const { open } = require('./lib.cjs');
const COLS = ['team', 'name', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun', 'note'];
(async () => {
  const { browser, page, logs } = await open('/');
  const where = async () => page.evaluate((COLS) => {
    const g = window.__grid; const ac = g.getActiveCell(); const s = g.getSelection();
    const r = s.range ? `r${s.range.start.row + 1}${COLS[s.range.start.col]}:r${s.range.end.row + 1}${COLS[s.range.end.col]}` : JSON.stringify(s);
    return `active r${ac?.row + 1} ${COLS[ac?.col]} range=${r}`;
  }, COLS);
  const changes = async () => page.evaluate(() => { const c = window.__rowsChanges; const out = c.map((x) => x.changed.map((r) => r.id + ':' + JSON.stringify([r.team, r.mon, r.tue, r.thu, r.fri, r.sat, r.sun]))); window.__rowsChanges = []; return out; });
  const span = async (rk, ck) => page.evaluate(([rk, ck]) => { const el = document.querySelector(`[data-row-key="${rk}"] [data-ssg-col-key="${ck}"]`); return el ? `${el.textContent} rs=${el.getAttribute('aria-rowspan')} cs=${el.getAttribute('aria-colspan')} w=${el.style.width} h=${el.style.height}` : 'none'; }, [rk, ck]);

  console.log('1) Team の結合を打って直す');
  await page.mouse.click(100, 330);
  await page.keyboard.type('Sales Tokyo');
  const ed = await page.evaluate(() => { const r = document.activeElement.getBoundingClientRect(); return `${document.activeElement.tagName} y=${r.y} h=${r.height}`; });
  console.log('  editor', ed);
  await page.keyboard.press('Enter'); await page.waitForTimeout(200);
  console.log('  after enter', await where());
  console.log('  changes', JSON.stringify(await changes()));
  console.log('  span p001 team', await span('p001', 'team'));
  await page.waitForTimeout(1800);
  console.log('  saves', JSON.stringify(await page.evaluate(() => window.__saves.map((s) => `${s.ok}:${s.rows.map((r) => r.id + '=' + r.team).join(',')}`))));
  console.log('  status', await page.textContent('[data-testid=save-status]'));
  await page.keyboard.press('Control+z'); await page.waitForTimeout(200);
  console.log('  undo changes', JSON.stringify(await changes()), await where());
  await page.keyboard.press('Control+y'); await page.waitForTimeout(200);
  console.log('  redo changes', JSON.stringify(await changes()), await where());
  await page.keyboard.press('Control+z'); await page.waitForTimeout(200); await changes();

  console.log('2) 横の結合の値を書き換える(幅が変わるか)');
  await page.mouse.click(800, 396); // r7 trip
  await page.keyboard.press('F2'); await page.waitForTimeout(100);
  await page.keyboard.press('Control+a'); await page.keyboard.type('Trip Kobe · 2d'); await page.keyboard.press('Enter'); await page.waitForTimeout(250);
  console.log('  changes', JSON.stringify(await changes()));
  for (const c of ['thu', 'fri', 'sat', 'sun']) console.log('  p007', c, await span('p007', c));
  console.log('  ', await where());
  console.log('3) 結合を解く値');
  await page.mouse.click(330, 180); // r1 training 2d
  await page.keyboard.type('Remote'); await page.keyboard.press('Tab'); await page.waitForTimeout(250);
  console.log('  changes', JSON.stringify(await changes()), await where());
  for (const c of ['mon', 'tue']) console.log('  p001', c, await span('p001', c));
  console.log('4) 1 日を 3 日へ(結合を作る): r2 Wed に Trip Kyoto · 3d');
  await page.mouse.click(530, 216);
  await page.keyboard.type('Trip Kyoto · 3d'); await page.keyboard.press('Enter'); await page.waitForTimeout(250);
  console.log('  changes', JSON.stringify(await changes()));
  for (const c of ['wed', 'thu', 'fri']) console.log('  p002', c, await span('p002', c));
  console.log('5) Delete を Team の結合で');
  await page.mouse.click(100, 560); // Sales West
  await page.keyboard.press('Delete'); await page.waitForTimeout(250);
  console.log('  changes', JSON.stringify(await changes()), await where());
  console.log('  span p010 team', await span('p010', 'team'), '| p011', await span('p011', 'team'));
  await page.keyboard.press('Control+z'); await page.waitForTimeout(250);
  console.log('  undo', JSON.stringify(await changes()), await where());
  console.log('6) Delete を横の結合で (r8 vacation)');
  await page.mouse.click(800, 432);
  await page.keyboard.press('Delete'); await page.waitForTimeout(250);
  console.log('  changes', JSON.stringify(await changes()), await where());
  await page.screenshot({ path: 'shots/05-after-edits.png' });
  await page.waitForTimeout(2500);
  console.log('  saves', JSON.stringify(await page.evaluate(() => window.__saves.map((s) => `${s.ok}:${s.rows.map((r) => r.id).join(',')}`))));
  console.log(logs.filter((l) => !l.includes('React DevTools') && !l.includes('HMR') && !l.includes('Fast Refresh')).join('\n'));
  await browser.close();
})();
