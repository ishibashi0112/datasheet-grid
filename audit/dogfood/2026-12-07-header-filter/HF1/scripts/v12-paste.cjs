const L = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await L.open({ query: '?motion=off' });
  const cellPos = (text) => page.evaluate((t) => { const c = [...document.querySelectorAll('[role="gridcell"]')].find(c => c.textContent === t); const r = c.getBoundingClientRect(); return { x: r.x + 20, y: r.y + r.height / 2 }; }, text);
  // グリッドのセルを Ctrl+C → 欄へ貼る
  const p = await cellPos('蝶ボルト M5');
  await page.mouse.click(p.x, p.y);
  await page.keyboard.press('Control+c');
  await page.waitForTimeout(200);
  const clip = await page.evaluate(() => navigator.clipboard.readText());
  console.log('grid copy', JSON.stringify(clip));
  await L.input(page, 'name').click();
  await page.keyboard.press('Control+v');
  await L.settle(page, 700);
  console.log('paste grid copy: field', JSON.stringify(await L.input(page, 'name').inputValue()), JSON.stringify((await L.filters(page)).columnFilters.name), (await L.counts(page)).shown, 'exp', await L.expectCount(page, "r => r.name.includes('蝶ボルト M5')"));
  // Excel 風(末尾に改行)
  for (const s of ['蝶ボルト M5\r\n', ' 蝶ボルト M5 ', '1000\r\n']) {
    const key = s.startsWith('1000') ? 'price' : 'name';
    await page.evaluate((s) => navigator.clipboard.writeText(s), s);
    await L.input(page, key).click();
    await page.keyboard.press('Control+a');
    await page.keyboard.press('Control+v');
    await L.settle(page, 700);
    console.log('paste', JSON.stringify(s), ': field', JSON.stringify(await L.input(page, key).inputValue()), JSON.stringify((await L.filters(page)).columnFilters[key] ?? null), (await L.counts(page)).shown, 'inv', await L.input(page, key).getAttribute('aria-invalid'));
    await page.keyboard.press('Control+a'); await page.keyboard.press('Backspace'); await L.settle(page, 600);
  }
  // 1.16 からのフィルター画面で同じ(前後に空白)を打つ
  await L.input(page, 'name').click();
  await page.keyboard.press('Alt+ArrowDown');
  await page.waitForTimeout(500);
  await page.locator('.ssg-filter-popover input[aria-label="条件の値"]').first().fill('蝶ボルト M5 ');
  await page.waitForTimeout(400);
  await page.locator('.ssg-filter-popover button.ssg-filter-btn-primary').click();
  await L.settle(page, 600);
  console.log('popover trailing space', JSON.stringify((await L.filters(page)).columnFilters.name), (await L.counts(page)).shown);
  console.log(logs.filter((l) => !l.includes('vite') && !l.includes('DevTools')));
  await browser.close();
})();
