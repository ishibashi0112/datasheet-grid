const { open, changes, active, rowsLen, lastRows, focusInfo, SHOTS } = require('./t-common.cjs');
const variant = process.argv[2] || 'type-ascii';
(async () => {
  const { browser, page, logs } = await open();
  const k = page.keyboard;
  const show = async (label) => {
    const c = await changes(page);
    const nr = await page.evaluate(() => [...new Set([...document.querySelectorAll('[data-ssg-new-row]')].map((r) => r.getAttribute('data-ssg-new-row')))].join(','));
    const ed = await page.evaluate(() => document.querySelector('[role=group][aria-label$="を編集"]')?.getAttribute('aria-label') ?? null);
    console.log(`${label.padEnd(30)} act=${JSON.stringify(await active(page))} rows=${await rowsLen(page)} new=${nr} added=${c.addedCount} ed=${ed} focus=${await focusInfo(page)}`);
  };
  for (let n = 0; n < 7; n++) await k.press('Tab');
  await k.press('ArrowDown');
  await k.press('Control+End');
  await k.press('ArrowDown');
  await k.press('Home');
  await k.type('2026-12-18'); await k.press('Tab');
  await show('draft at employee');
  await k.press('End');
  await show('End');
  if (variant === 'type-ascii') {
    await k.type('kyakusaki');
    await show('typing note');
    await k.press('Tab');
    await show('Tab in note editor');
  } else if (variant === 'notype') {
    await k.press('Tab');
    await show('Tab on last col (no edit)');
  } else if (variant === 'insert-jp') {
    await k.type('客先');
    await show('insertText jp');
    await k.press('Tab');
    await show('Tab');
  }
  await page.waitForTimeout(300);
  await show('after 300ms');
  console.log(JSON.stringify(await lastRows(page, 2)));
  await browser.close();
  console.log(logs.filter((l) => !/vite|DevTools/.test(l)).join('\n'));
})();
