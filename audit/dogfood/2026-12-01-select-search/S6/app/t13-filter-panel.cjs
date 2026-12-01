const { open, shot, cellLocator } = require('./lib.cjs');
const url = process.argv[2] ?? 'http://localhost:5616/';
(async () => {
  const { browser, page, logs } = await open(url);
  const out = {};
  const hdr = page.locator('[data-ssg-col-key=supplier]').filter({ has: page.locator('text=仕入先') }).first();
  await hdr.click({ button: 'right' });
  await page.waitForTimeout(300);
  await page.locator('[role=menuitem]', { hasText: 'フィルター…' }).first().click();
  await page.waitForTimeout(800);
  out.filterItems = await page.evaluate(() => [...document.querySelectorAll('.ssg-filter-popover label')].slice(0, 6).map(e => e.textContent.trim()));
  console.log(await shot(page, '13-supplier-filter'));
  // 検索欄に読みがな
  const search = page.locator('.ssg-filter-popover input[type=text], .ssg-filter-popover input[type=search]').first();
  if (await search.count()) {
    await search.click();
    await page.keyboard.type('yamada');
    await page.waitForTimeout(300);
    out.filterSearchAscii = await page.evaluate(() => [...document.querySelectorAll('.ssg-filter-popover label')].slice(0, 4).map(e => e.textContent.trim()));
    await search.fill('');
    await search.click();
    const cdp = await page.context().newCDPSession(page);
    await cdp.send('Input.imeSetComposition', { text: 'やまだ', selectionStart: 3, selectionEnd: 3 });
    await cdp.send('Input.insertText', { text: 'やまだ' });
    await page.waitForTimeout(400);
    out.filterSearchReading = await page.evaluate(() => [...document.querySelectorAll('.ssg-filter-popover label')].slice(0, 4).map(e => e.textContent.trim()));
    await search.fill('');
    await search.click();
    await page.keyboard.type('山田');
    await page.waitForTimeout(400);
    out.filterSearchKanji = await page.evaluate(() => [...document.querySelectorAll('.ssg-filter-popover label')].slice(0, 4).map(e => e.textContent.trim()));
    console.log(await shot(page, '13-supplier-filter-search'));
  }
  await page.keyboard.press('Escape');
  await page.waitForTimeout(300);
  // ツールパネル(列の表示)
  await hdr.click({ button: 'right' });
  await page.waitForTimeout(300);
  await page.locator('[role=menuitem]', { hasText: '列の表示' }).first().click();
  await page.waitForTimeout(800);
  console.log(await shot(page, '13-toolpanel'));
  out.toolpanel = await page.evaluate(() => document.querySelector('.ssg-toolpanel')?.textContent.slice(0, 300));
  console.log(JSON.stringify(out, null, 1));
  console.log(logs.filter(l => !l.includes('DevTools')).join('\n'));
  await browser.close();
})();
