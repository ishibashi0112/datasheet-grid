const { open, shot, clickCell, cellText, imeType } = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await open();
  const pop = () => page.evaluate(() => { const o = [...document.querySelectorAll('[role=option]')]; return `${o.length} opts, hl=${o.find(x => x.getAttribute('aria-selected') === 'true')?.querySelector('.ssg-select-editor-option-label').textContent ?? 'なし'}, input="${document.activeElement.value}"`; });
  const raw = (k, f) => page.evaluate(([k, f]) => { const rc = window.__rowsChanges.at(-1); return rc ? JSON.stringify(rc.find(r => r.id === k)?.[f]) : '(no change)'; }, [k, f]);
  const cases = [
    ['点検者 F2→BS→Enter', 'IN-00002', 'inspector', ['F2', 'Backspace']],
    ['点検者 F2→a→BS→Enter', 'IN-00003', 'inspector', ['F2', 'a', 'Backspace']],
    ['点検者 F2→Ctrl+A→Delete→Tab', 'IN-00004', 'inspector', ['F2', 'Control+a', 'Delete'], 'Tab'],
    ['設備 F2→BS→Enter', 'IN-00005', 'equipmentId', ['F2', 'Backspace']],
    ['設備 x→BS→Enter', 'IN-00006', 'equipmentId', ['x', 'Backspace']],
    ['部品 F2→BS→Enter', 'IN-00008', 'partId', ['F2', 'Backspace']],
  ];
  for (const [name, key, col, keys, last = 'Enter'] of cases) {
    const before = await cellText(page, key, col);
    const n0 = await page.evaluate(() => window.__rowsChanges.length);
    await clickCell(page, key, col);
    for (const k of keys) { await page.keyboard.press(k); await page.waitForTimeout(150); }
    await page.waitForTimeout(col === 'partId' ? 900 : 200);
    const p = await pop();
    await page.keyboard.press(last);
    await page.waitForTimeout(300);
    const n1 = await page.evaluate(() => window.__rowsChanges.length);
    console.log(name, '| before', JSON.stringify(before), '| state', p, '| after', JSON.stringify(await cellText(page, key, col)), '| changes', n1 - n0, n1 > n0 ? await raw(key, col) : '', '| editor', await page.evaluate(() => !!document.querySelector('.ssg-select-editor-popover')));
    if (await page.evaluate(() => !!document.querySelector('.ssg-select-editor-popover'))) { await page.keyboard.press('Escape'); await page.waitForTimeout(100); }
  }
  await browser.close();
})();
