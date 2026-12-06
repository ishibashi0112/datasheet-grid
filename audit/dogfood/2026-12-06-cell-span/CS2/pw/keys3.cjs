const { open } = require('./lib.cjs');
const COLS = ['team', 'name', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun', 'note'];
(async () => {
  for (const path of ['/', '/nospan']) {
    console.log('=====', path);
    const { browser, page } = await open(path);
    const where = async () => page.evaluate((COLS) => {
      const g = window.__grid;
      const ac = g.getActiveCell();
      const s = g.getSelection();
      const r = s.range ? `r${s.range.start.row + 1}${COLS[s.range.start.col]}:r${s.range.end.row + 1}${COLS[s.range.end.col]}` : JSON.stringify(s);
      return `active r${ac.row + 1} ${COLS[ac.col]}  range=${r}`;
    }, COLS);
    const press = async (k) => { await page.keyboard.press(k); await page.waitForTimeout(60); console.log(`  ${k} ->`, await where()); };
    await page.mouse.click(210, 252); console.log(' start', await where());
    for (const k of ['Shift+ArrowLeft', 'Shift+ArrowDown', 'Shift+ArrowUp', 'Shift+ArrowUp']) await press(k);
    await page.keyboard.down('Shift'); await page.mouse.click(210, 756); await page.keyboard.up('Shift');
    await page.waitForTimeout(80); console.log('  shift+click r17 name ->', await where());
    // 単純: r3 name → Shift+Left → Shift+Up → Shift+Down
    await page.mouse.click(210, 252); console.log(' start', await where());
    for (const k of ['Shift+ArrowLeft', 'Shift+ArrowUp', 'Shift+ArrowDown', 'Shift+ArrowRight']) await press(k);
    // Shift+click のあとで縮める: r3 name → Shift+click r5 team(merge) → Shift+click r5 name
    await page.mouse.click(210, 252);
    await page.keyboard.down('Shift'); await page.mouse.click(100, 324); await page.keyboard.up('Shift'); await page.waitForTimeout(80);
    console.log('  shift+click r5 team ->', await where());
    await page.keyboard.down('Shift'); await page.mouse.click(210, 324); await page.keyboard.up('Shift'); await page.waitForTimeout(80);
    console.log('  shift+click r5 name ->', await where());
    await browser.close();
  }
})();
