const { open } = require('./lib.cjs');
const COLS = ['team', 'name', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun', 'note'];
(async () => {
  const { browser, page, logs } = await open('/', { clipboard: true });
  const where = async () => page.evaluate((COLS) => {
    const g = window.__grid; const ac = g.getActiveCell(); const s = g.getSelection();
    const r = s.range ? `r${s.range.start.row + 1}${COLS[s.range.start.col]}:r${s.range.end.row + 1}${COLS[s.range.end.col]}` : JSON.stringify(s);
    return ac ? `active r${ac.row + 1} ${COLS[ac.col]} range=${r}` : 'none';
  }, COLS);
  const scrollTop = () => page.evaluate(() => window.__grid.getScrollPosition().top);
  const changes = async () => page.evaluate(() => { const c = window.__rowsChanges; const out = c.map((x) => `${x.changed.length} rows: ${x.changed[0]?.id}..${x.changed.at(-1)?.id}`); window.__rowsChanges = []; return out; });
  // Mobile〜Support の Team を Platform にして 37 行の結合を作る(setCellValues ではなく貼り付けで)
  await page.evaluate(() => window.__grid.selectRange({ start: { row: 30, col: 0 }, end: { row: 52, col: 0 } }));
  await page.evaluate(() => window.__grid.focus());
  await page.evaluate(() => navigator.clipboard.writeText('Platform'));
  await page.keyboard.press('Control+v'); await page.waitForTimeout(400);
  console.log('paste fill', JSON.stringify(await changes()));
  const sp = await page.evaluate(() => { const el = document.querySelector('[data-row-key="p017"] [data-ssg-col-key="team"]'); return el && `${el.getAttribute('aria-rowspan')} h=${el.style.height}`; });
  console.log('platform span', sp);
  // 結合の途中までスクロール(上が切れる)
  await page.evaluate(() => window.__grid.setScrollPosition({ top: 900 })); await page.waitForTimeout(400);
  console.log('scrollTop', await scrollTop());
  await page.screenshot({ path: 'shots/50-tall-scrolled.png' });
  // 結合の見えている所を 3 か所押す
  for (const y of [200, 500, 800]) {
    const h = await page.evaluate((y) => { const el = document.elementFromPoint(100, y); const c = el?.closest('[role="gridcell"]'); return c ? `${c.closest('[data-row-key]').getAttribute('data-row-key')}/${c.getAttribute('data-ssg-col-key')} rs=${c.getAttribute('aria-rowspan')}` : el?.className; }, y);
    await page.mouse.click(100, y); await page.waitForTimeout(250);
    console.log(`click y=${y} hit=${h} ->`, await where(), 'scrollTop', await scrollTop());
  }
  // 編集を始める(見えている一番上の行に開くか)
  await page.keyboard.press('F2'); await page.waitForTimeout(250);
  const ed = await page.evaluate(() => { const a = document.activeElement; const r = a.getBoundingClientRect(); const body = document.querySelector('.ssg-col-header, [role="columnheader"]').getBoundingClientRect(); return `${a.tagName} value=${a.value} y=${Math.round(r.y)} h=${Math.round(r.height)} headerBottom=${Math.round(body.bottom)}`; });
  console.log('editor', ed, 'scrollTop', await scrollTop());
  await page.screenshot({ path: 'shots/51-tall-editor.png' });
  await page.keyboard.press('Control+a'); await page.keyboard.type('Engineering'); await page.keyboard.press('Enter'); await page.waitForTimeout(300);
  console.log('commit', JSON.stringify(await changes()), await where(), 'scrollTop', await scrollTop());
  await page.keyboard.press('Control+z'); await page.waitForTimeout(300);
  console.log('undo', JSON.stringify(await changes()), await where(), 'scrollTop', await scrollTop());
  // 矢印で結合から右へ(押した行を覚えるか: 押したのは y=800 の行)
  await page.evaluate(() => window.__grid.setScrollPosition({ top: 900 })); await page.waitForTimeout(300);
  await page.mouse.click(100, 600); await page.waitForTimeout(200);
  const rowAt = await page.evaluate(() => { const el = document.elementFromPoint(210, 600); return el?.closest('[data-row-key]')?.getAttribute('data-row-key'); });
  await page.keyboard.press('ArrowRight'); await page.waitForTimeout(200);
  console.log('clicked at row', rowAt, 'ArrowRight ->', await where(), 'scrollTop', await scrollTop());
  // PageDown / PageUp
  await page.mouse.click(100, 600); await page.waitForTimeout(200);
  await page.keyboard.press('PageDown'); await page.waitForTimeout(200);
  console.log('PageDown ->', await where(), 'scrollTop', await scrollTop());
  await page.keyboard.press('PageUp'); await page.waitForTimeout(200);
  console.log('PageUp ->', await where(), 'scrollTop', await scrollTop());
  await page.keyboard.press('PageUp'); await page.waitForTimeout(200);
  console.log('PageUp ->', await where(), 'scrollTop', await scrollTop());
  console.log(logs.filter((l) => !l.includes('React DevTools') && !l.includes('HMR') && !l.includes('Fast Refresh')).join('\n'));
  await browser.close();
})();
