const L = require('./lib.cjs');
async function scenario(label, fn) {
  const { browser, page, logs } = await L.open({ query: '?motion=off' });
  await page.evaluate(() => {
    window.__focusLog = [];
    document.addEventListener('focusin', (e) => window.__focusLog.push('in:' + (e.target.getAttribute('aria-label') || e.target.className.slice(0, 30))), true);
  });
  await fn(page);
  const r = await page.evaluate(() => ({
    filterVal: document.querySelector('.ssg-header-filter-cell[data-ssg-header-filter-key="name"] input').value,
    state: JSON.stringify(window.__grid.getState().filters.columnFilters),
    active: document.activeElement?.getAttribute('aria-label') || document.activeElement?.className.slice(0, 40),
    editor: !!document.querySelector('.ssg-cell-editor'),
    editorVal: document.querySelector('.ssg-cell-editor input, .ssg-cell-editor textarea')?.value,
    focusLog: window.__focusLog.join(' > '),
    row1: JSON.stringify(window.__rows.find((r) => r.id === 1)?.name),
  }));
  console.log(label, JSON.stringify(r, null, 0));
  await browser.close();
}
(async () => {
  // a: 打って Enter、↓、打つ
  await scenario('a Enter→↓→type', async (page) => {
    await L.input(page, 'name').click();
    await page.keyboard.type('ボルト');
    await page.keyboard.press('Enter');
    await page.waitForTimeout(600);
    await page.keyboard.press('ArrowDown');
    await page.waitForTimeout(300);
    await page.keyboard.type('X');
    await page.waitForTimeout(300);
  });
  // b: 打って待つ(Enter なし)、↓、打つ
  await scenario('b wait→↓→type', async (page) => {
    await L.input(page, 'name').click();
    await page.keyboard.type('ボルト');
    await page.waitForTimeout(800);
    await page.keyboard.press('ArrowDown');
    await page.waitForTimeout(300);
    await page.keyboard.type('X');
    await page.waitForTimeout(300);
  });
  // c: 打たずに ↑ で入って ↓ で戻って打つ
  await scenario('c cell→↑→↓→type', async (page) => {
    await page.mouse.click(260, 307);
    await page.keyboard.press('ArrowUp');
    await page.waitForTimeout(200);
    await page.keyboard.press('ArrowDown');
    await page.waitForTimeout(300);
    await page.keyboard.type('X');
    await page.waitForTimeout(300);
  });
  // d: 普通にセルを押して打つ
  await scenario('d cell→type', async (page) => {
    await page.mouse.click(260, 307);
    await page.keyboard.type('X');
    await page.waitForTimeout(300);
  });
  // e: 欄を押して何も打たずに ↓ → 打つ
  await scenario('e click filter→↓→type', async (page) => {
    await L.input(page, 'name').click();
    await page.keyboard.press('ArrowDown');
    await page.waitForTimeout(300);
    await page.keyboard.type('X');
    await page.waitForTimeout(300);
  });
  // f: Esc で表へ戻って打つ
  await scenario('f Esc→type', async (page) => {
    await page.mouse.click(260, 307);
    await page.keyboard.press('ArrowUp');
    await page.keyboard.type('ボルト');
    await page.keyboard.press('Enter');
    await page.waitForTimeout(500);
    await page.keyboard.press('Escape');
    await page.waitForTimeout(300);
    await page.keyboard.type('X');
    await page.waitForTimeout(300);
  });
  // g: ↓ のあと矢印で動いてから打つ
  await scenario('g ↓→→→type', async (page) => {
    await L.input(page, 'name').click();
    await page.keyboard.press('ArrowDown');
    await page.waitForTimeout(200);
    await page.keyboard.press('ArrowRight');
    await page.waitForTimeout(200);
    await page.keyboard.type('X');
    await page.waitForTimeout(300);
  });
  // h: ↓ のあと F2
  await scenario('h ↓→F2→type', async (page) => {
    await L.input(page, 'name').click();
    await page.keyboard.press('ArrowDown');
    await page.waitForTimeout(200);
    await page.keyboard.press('F2');
    await page.waitForTimeout(200);
    await page.keyboard.type('X');
    await page.waitForTimeout(300);
  });
})();
