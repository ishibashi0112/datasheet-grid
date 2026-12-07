// 条件のボタンへキーで行けるか
const { open, filterInput } = require('../pw/lib.cjs');
(async () => {
  const { browser, page } = await open(process.argv[2] || '');
  const out = [];
  const fe = () => page.evaluate(() => { const a = document.activeElement; return `${a?.tagName}.${a?.className?.split(' ')[0]} "${a?.getAttribute('aria-label') ?? ''}"`; });
  out.push('条件のボタンの要素=' + JSON.stringify(await page.evaluate(() => { const o = document.querySelector('[data-ssg-header-filter-key="content"] .ssg-header-filter-operator'); return { tag: o.tagName, html: o.outerHTML.slice(0, 300) }; })));
  await (await filterInput(page, 'content')).click();
  for (const k of ['Shift+Tab', 'Tab', 'Shift+Tab']) { await page.keyboard.press(k); await page.waitForTimeout(100); out.push(`${k} → ${await fe()}`); }
  await (await filterInput(page, 'content')).click();
  for (const k of ['Alt+ArrowUp', 'Control+ArrowDown', 'F4']) { await page.keyboard.press(k); await page.waitForTimeout(300); out.push(`欄で ${k} → ${await fe()} popover=${await page.locator('.ssg-filter-popover').count()}`); if (await page.locator('.ssg-filter-popover').count()) { await page.keyboard.press('Escape'); await page.waitForTimeout(200); } await (await filterInput(page, 'content')).click(); }
  // Alt+↓ のフィルター画面で「で始まる」を選べるか(担当 = text 列。filterConditions={2} の表)
  await (await filterInput(page, 'staff')).click();
  await page.keyboard.press('Alt+ArrowDown');
  await page.waitForTimeout(600);
  out.push('担当で Alt+↓ の画面: ' + JSON.stringify((await page.locator('.ssg-filter-popover').innerText()).replace(/\n/g, '|').slice(0, 120)) + ' focus=' + await fe());
  console.log(out.join('\n'));
  await browser.close();
})();
