// キーで欄へ入る・欄の中のキー
const { open, counts, filters, activeEl, filterInput, activeCell } = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await open(process.argv[2] || '');
  const out = [];
  const where = async (label) => {
    const a = await activeEl(page);
    const ac = await activeCell(page);
    out.push(`${label}: focus=${JSON.stringify(a)} active=${JSON.stringify(ac)}`);
  };
  // body cell row1 担当
  const cell = page.locator('.ssg-body-row').first().locator('.ssg-body-cell').nth(2);
  const firstRowCells = await page.evaluate(() => [...document.querySelectorAll('.ssg-body-row')].slice(0, 2).map((r) => ({ key: r.getAttribute('data-row-key'), pane: r.getAttribute('data-pane'), cells: [...r.querySelectorAll('.ssg-body-cell')].map((c) => [...c.attributes].map((a) => a.name).join(',')).slice(0, 2) })));
  out.push('rows: ' + JSON.stringify(firstRowCells));
  // locate the first visible body cell of staff column by x coordinate of header
  const hb = await page.locator('.ssg-header-filter-cell[data-ssg-header-filter-key="staff"]').boundingBox();
  await page.mouse.click(hb.x + 30, hb.y + hb.height + 15);
  await page.waitForTimeout(150);
  await where('row1 担当 クリック');
  await page.keyboard.press('ArrowUp');
  await page.waitForTimeout(150);
  await where('↑');
  await page.keyboard.type('鈴木');
  await page.keyboard.press('Enter');
  await page.waitForTimeout(100);
  out.push('Enter 直後 filters=' + JSON.stringify((await filters(page)).columnFilters) + ' counts=' + JSON.stringify(await counts(page)));
  await where('Enter 後');
  for (let i = 0; i < 4; i++) { await page.keyboard.press('Tab'); await page.waitForTimeout(100); await where(`Tab ${i + 1}`); }
  for (let i = 0; i < 2; i++) { await page.keyboard.press('Shift+Tab'); await page.waitForTimeout(100); await where(`Shift+Tab ${i + 1}`); }
  // in count field? type then Esc
  await page.keyboard.type('7');
  await page.waitForTimeout(50);
  await page.keyboard.press('Escape');
  await page.waitForTimeout(400);
  await where('7 → Esc');
  out.push('Esc 後 filters=' + JSON.stringify((await filters(page)).columnFilters));
  // ↑ again then ↓
  await page.keyboard.press('ArrowUp');
  await page.waitForTimeout(100);
  await where('↑ (2 回目)');
  await page.keyboard.press('ArrowDown');
  await page.waitForTimeout(100);
  await where('↓');
  await page.keyboard.press('ArrowUp');
  await page.keyboard.press('Alt+ArrowDown');
  await page.waitForTimeout(600);
  const pop = await page.evaluate(() => { const p = document.querySelector('.ssg-filter-popover, [role="dialog"]'); return p ? { cls: p.className, text: p.textContent.slice(0, 120) } : null; });
  out.push('Alt+↓ popover=' + JSON.stringify(pop));
  await where('Alt+↓');
  await page.screenshot({ path: '/tmp/dogfood-hf/HF5/shots/t2-altdown.png' });
  await page.keyboard.press('Escape');
  await page.waitForTimeout(300);
  await where('popover Esc');
  // first field Shift+Tab: go to date field (first) via clicking then Shift+Tab
  await (await filterInput(page, 'date')).click();
  await page.keyboard.press('Shift+Tab');
  await page.waitForTimeout(150);
  await where('最初の欄 Shift+Tab');
  // last field Tab
  await (await filterInput(page, 'updatedAt')).click();
  await page.waitForTimeout(200);
  await where('最後の欄 click');
  await page.keyboard.press('Tab');
  await page.waitForTimeout(200);
  await where('最後の欄 Tab');
  // Tab from grid → out of grid
  await page.keyboard.press('Tab');
  await page.waitForTimeout(150);
  await where('表から Tab');
  console.log(out.join('\n'));
  console.log(logs.filter((l) => !l.includes('[vite]')).join('\n'));
  await browser.close();
})();
