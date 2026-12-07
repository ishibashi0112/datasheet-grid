// どの操作で EFFECT_RELAY_TEAR が出るか
const { open, counts, filters, filterInput } = require('../pw/lib.cjs');
(async () => {
  const { browser, page, logs } = await open(process.argv[2] || '');
  const out = [];
  let seen = 0;
  const mark = async (label) => { await page.waitForTimeout(400); const n = logs.filter((l) => l.includes('EFFECT_RELAY_TEAR') || l.includes('EFFECT_WRITES') || l.includes('[warning]')).length; out.push(`${label}: warnings so far=${n} (new ${n - seen})`); seen = n; };
  await mark('開いた');
  const steps = (process.argv[3] || 'type,clear,apply2,clearx').split(',');
  for (const s of steps) {
    if (s === 'type') { await (await filterInput(page, 'staff')).click(); await page.keyboard.type('佐藤'); await page.waitForTimeout(500); }
    if (s === 'typeempty') { await (await filterInput(page, 'staff')).click(); await page.keyboard.press('Control+a'); await page.keyboard.press('Backspace'); await page.waitForTimeout(500); }
    if (s === 'clear') { await page.getByRole('button', { name: '条件をすべて外す' }).click(); }
    if (s === 'apply2') { await page.getByRole('button', { name: '件数: 3 未満 または 20 以上' }).click(); }
    if (s === 'clearx') { await page.locator('.ssg-header-filter-cell[data-ssg-header-filter-key="count"] .ssg-header-filter-clear').click(); }
    if (s === 'staffx') { await page.locator('.ssg-header-filter-cell[data-ssg-header-filter-key="staff"] .ssg-header-filter-clear').click(); }
    if (s === 'chipx') { await page.locator('.ssg-bar-chip button, .ssg-filter-chip button').first().click(); }
    if (s === 'num') { await (await filterInput(page, 'priority')).click(); await page.keyboard.type('3'); await page.keyboard.press('Enter'); }
    if (s === 'summary') { await page.locator('.ssg-header-filter-cell[data-ssg-header-filter-key="count"] .ssg-header-filter-summary').click(); await page.waitForTimeout(500); }
    if (s === 'esc') { await page.keyboard.press('Escape'); }
    if (s === 'sort') { await page.locator('.ssg-header-cell[data-ssg-col-key="count"]').first().click(); }
    if (s === 'blur') { await page.locator('#memo').click(); }
    await mark(s);
  }
  console.log(out.join('\n'));
  console.log(logs.filter((l) => l.includes('[warning]') || l.includes('[error]')).map((l) => l.slice(0, 260)).join('\n---\n'));
  await browser.close();
})();
