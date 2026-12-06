const { open } = require('./lib.cjs');
const COLS = ['team', 'name', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun', 'note'];
(async () => {
  const { browser, page, logs } = await open('/');
  const where = async () => page.evaluate((COLS) => {
    const g = window.__grid;
    const ac = g.getActiveCell();
    const s = g.getSelection();
    if (!ac) return 'none';
    const r = s.range ? `${s.range.start.row},${s.range.start.col}-${s.range.end.row},${s.range.end.col}` : JSON.stringify(s);
    return `r${ac.row + 1}(${g.getRowKey(ac.row)}) ${COLS[ac.col]} sel=${r}`;
  }, COLS);
  const press = async (k, n = 1) => { for (let i = 0; i < n; i++) { await page.keyboard.press(k); await page.waitForTimeout(60); } console.log(`${k}${n > 1 ? 'x' + n : ''} ->`, await where()); };
  // row7 Mon (x≈330,y=396)
  await page.mouse.click(330, 396); console.log('start', await where());
  await press('Tab'); await press('Tab'); await press('Tab'); await press('Tab'); await press('Tab');
  await press('Shift+Tab'); await press('Shift+Tab'); await press('Shift+Tab');
  console.log('--- arrows: row9 sat up');
  await page.mouse.click(850, 468); console.log('start', await where());
  await press('ArrowUp'); await press('ArrowUp'); await press('ArrowUp'); await press('ArrowUp');
  await press('ArrowDown'); await press('ArrowDown'); await press('ArrowDown');
  console.log('--- right through merge row 7 from Wed');
  await page.mouse.click(530, 396); console.log('start', await where());
  await press('ArrowRight'); await press('ArrowRight'); await press('ArrowLeft'); await press('ArrowLeft');
  console.log('--- team merge: from name row5 left');
  await page.mouse.click(210, 324); console.log('start', await where());
  await press('ArrowLeft'); await press('ArrowRight'); await press('ArrowLeft'); await press('ArrowDown'); await press('ArrowUp'); await press('ArrowUp');
  console.log('--- team merge PageDown / Ctrl+Down / End');
  await page.mouse.click(100, 300); console.log('start', await where());
  await press('PageDown'); await press('PageDown'); await press('PageUp'); await press('PageUp');
  await press('Control+ArrowDown'); await press('Control+ArrowUp');
  await press('ArrowRight'); await press('Control+ArrowRight'); await press('Control+ArrowLeft');
  console.log('--- Shift+arrows from name row 3');
  await page.mouse.click(210, 252); console.log('start', await where());
  await press('Shift+ArrowLeft'); await press('Shift+ArrowRight'); await press('Shift+ArrowDown', 3); await press('Shift+ArrowRight', 3);await press('Shift+ArrowRight');  await press('Shift+ArrowLeft'); await press('Shift+ArrowUp', 3);
  console.log(logs.filter((l) => !l.includes('React DevTools') && !l.includes('HMR')).join('\n'));
  await browser.close();
})();
