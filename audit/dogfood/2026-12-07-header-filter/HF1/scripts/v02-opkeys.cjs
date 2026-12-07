const L = require('./lib.cjs');
const short = (a) => a ? `${a.tag}${a.hfKey ? '[hf:' + a.hfKey + ']' : ''}${a.aria ? '(' + a.aria + ')' : ''} ac=${a.activeCell ? a.activeCell.row + ',' + a.activeCell.col : 'null'}` : 'null';
(async () => {
  const { browser, page, logs } = await L.open({ query: '?motion=off' });
  const info = await page.evaluate(() => {
    const c = document.querySelector('.ssg-header-filter-cell[data-ssg-header-filter-key="price"]');
    return [...c.querySelectorAll('select,input,button')].map((e) => `${e.tagName} tabindex=${e.getAttribute('tabindex')} aria=${e.getAttribute('aria-label')} title=${e.getAttribute('title')}`);
  });
  console.log(info);
  await L.input(page, 'stock').click();
  await page.keyboard.press('Shift+Tab');
  console.log('Shift+Tab from stock input:', short(await L.activeInfo(page)));
  await L.input(page, 'price').click();
  await page.keyboard.press('Shift+Tab');
  console.log('Shift+Tab from price input:', short(await L.activeInfo(page)));
  // Alt+ArrowUp / F4 / Ctrl+ArrowDown on input?
  await L.input(page, 'price').click();
  for (const k of ['Alt+ArrowUp', 'Control+ArrowDown', 'F4']) {
    await page.keyboard.press(k); await page.waitForTimeout(300);
    console.log(k, short(await L.activeInfo(page)), 'popover', await page.locator('.ssg-filter-popover').count());
    await page.keyboard.press('Escape'); await page.waitForTimeout(200);
    await L.input(page, 'price').click();
  }
  // operator select via click then keyboard
  const sel = L.cell(page, 'price').locator('select.ssg-header-filter-operator-select');
  await sel.focus();
  console.log('select focused', short(await L.activeInfo(page)));
  await page.keyboard.press('Tab');
  console.log('Tab from select', short(await L.activeInfo(page)));
  await sel.focus();
  await page.keyboard.press('Escape');
  await page.waitForTimeout(200);
  console.log('Esc from select', short(await L.activeInfo(page)));
  await sel.focus();
  await page.keyboard.press('ArrowDown');
  await page.waitForTimeout(200);
  console.log('ArrowDown on select', short(await L.activeInfo(page)), 'value', await sel.inputValue());
  console.log(logs.filter((l) => !l.includes('vite') && !l.includes('DevTools')));
  await browser.close();
})();
