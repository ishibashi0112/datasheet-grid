const L = require('./lib.cjs');
(async () => {
  const { browser, page, context, logs } = await L.open({ query: '?motion=off' });
  const row1 = () => page.evaluate(() => JSON.stringify(window.__rows.find(r => r.id === 1)));
  // セルを編集(1 行目 品名)
  const firstName = page.locator('.ssg-body-row').first().locator('[role="gridcell"]').nth(1);
  const cells = await page.evaluate(() => { const r = document.querySelector('.ssg-body-row[data-row-key="1"]') || document.querySelector('.ssg-body-row'); return [...r.querySelectorAll('[role="gridcell"]')].map(c => c.textContent.slice(0, 12) + '@' + Math.round(c.getBoundingClientRect().x) + ',' + Math.round(c.getBoundingClientRect().y)); });
  console.log(cells);
  const nameCell = await page.evaluate(() => { const c = [...document.querySelectorAll('[role="gridcell"]')].find(c => c.textContent.startsWith('六角ボルト M8×30')); const r = c.getBoundingClientRect(); return { x: r.x + 20, y: r.y + r.height / 2 }; });
  await page.mouse.click(nameCell.x, nameCell.y);
  await page.keyboard.type('六角ボルト M8×35');
  await page.keyboard.press('Enter');
  await page.waitForTimeout(300);
  console.log('edited', await row1(), 'unsaved', await page.locator('[data-testid="unsaved"]').textContent());
  // 欄へ ↑ ↑(1 行目に戻ってから)
  await page.mouse.click(nameCell.x, nameCell.y);
  await page.keyboard.press('ArrowUp');
  console.log('focus', (await L.activeInfo(page)).hfKey);
  await page.keyboard.type('M8');
  await page.keyboard.press('Control+z');
  await page.waitForTimeout(300);
  console.log('Ctrl+Z in field: field', JSON.stringify(await L.input(page, 'name').inputValue()), 'row1', await row1());
  await page.keyboard.press('Control+z');
  await page.waitForTimeout(300);
  console.log('Ctrl+Z again: field', JSON.stringify(await L.input(page, 'name').inputValue()), 'row1', await row1());
  await page.keyboard.type('M8×3');
  await page.keyboard.press('Control+a');
  await page.waitForTimeout(100);
  console.log('Ctrl+A: selection in field', await page.evaluate(() => { const e = document.activeElement; return [e.selectionStart, e.selectionEnd, e.value.length]; }), 'grid selection', JSON.stringify(await page.evaluate(() => window.__grid.getSelection?.())));
  await page.keyboard.press('Control+c');
  await page.waitForTimeout(100);
  console.log('clipboard after Ctrl+C', JSON.stringify(await page.evaluate(() => navigator.clipboard.readText())));
  await page.evaluate(() => navigator.clipboard.writeText('ナット\tX\n蝶\tY'));
  await page.keyboard.press('Control+v');
  await page.waitForTimeout(200);
  console.log('Ctrl+V multi-line TSV: field', JSON.stringify(await L.input(page, 'name').inputValue()), 'row1', await row1());
  await L.settle(page, 600);
  console.log('filter', JSON.stringify((await L.filters(page)).columnFilters), (await L.counts(page)).shown);
  await page.keyboard.press('Control+a'); await page.keyboard.press('Delete');
  await page.waitForTimeout(100);
  console.log('Delete: field', JSON.stringify(await L.input(page, 'name').inputValue()), 'row1', await row1());
  // Excel shortcuts in field
  await page.keyboard.type('a');
  for (const k of ['Control+d', 'Control+;', 'Control+r', 'Control+x', 'Shift+Space', 'Control+Space', 'F2', 'Home', 'End', 'PageDown']) {
    await page.keyboard.press(k);
    await page.waitForTimeout(150);
    const a = await L.activeInfo(page);
    console.log(k.padEnd(14), 'focus', a.hfKey || a.tag, 'field', JSON.stringify(await L.input(page, 'name').inputValue()), 'row1', (await row1()).slice(0, 60), 'sel', JSON.stringify(await page.evaluate(() => window.__grid.getSelection?.())));
    if (!a.hfKey) { await L.input(page, 'name').click(); }
  }
  // Ctrl+F in field
  await L.input(page, 'name').click();
  await page.keyboard.press('Control+f');
  await page.waitForTimeout(400);
  console.log('Ctrl+F in field: focus', JSON.stringify(await L.activeInfo(page)), 'findbar', await page.locator('.ssg-find-bar, [class*="find-bar"]').count());
  console.log(logs.filter((l) => !l.includes('vite') && !l.includes('DevTools')));
  await browser.close();
})();
