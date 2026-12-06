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
    const seq = async (x, y, keys) => { await page.mouse.click(x, y); await page.waitForTimeout(80); console.log(' start', await where()); for (const k of keys) await press(k); };
    console.log('A: r3 name, Shift+Left, Shift+Right');
    await seq(210, 252, ['Shift+ArrowLeft', 'Shift+ArrowRight']);
    console.log('B: r3 name, Shift+Left, Shift+Down, Shift+Up, Shift+Up');
    await seq(210, 252, ['Shift+ArrowLeft', 'Shift+ArrowDown', 'Shift+ArrowUp', 'Shift+ArrowUp']);
    console.log('C: r7 wed, Shift+Right, Shift+Right, Shift+Left, Shift+Left');
    await seq(530, 396, ['Shift+ArrowRight', 'Shift+ArrowRight', 'Shift+ArrowLeft', 'Shift+ArrowLeft']);
    console.log('D: r6 thu, Shift+Down, Shift+Up');
    await seq(630, 360, ['Shift+ArrowDown', 'Shift+ArrowUp']);
    console.log('E: r5 fri, Shift+Down (into vacation r6 fri..sun), Shift+Down (r7 trip), Shift+Up, Shift+Up');
    await seq(740, 324, ['Shift+ArrowDown', 'Shift+ArrowDown', 'Shift+ArrowUp', 'Shift+ArrowUp']);
    await browser.close();
  }
})();
