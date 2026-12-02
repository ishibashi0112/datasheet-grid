const { open, shot, sleep, frames, changes } = require('./lib.cjs');
(async () => {
  const base = process.argv[2] || 'http://localhost:5643/';
  const { browser, page, logs } = await open(base, { dsf: 2 });
  await page.locator('.ssg-body-cell').first().click();
  await page.keyboard.press('Control+End');
  await frames(page, 3);
  await page.keyboard.press('ArrowDown');
  await frames(page, 3); await sleep(300);
  console.log('after down', JSON.stringify(await page.evaluate(() => window.__e3.grid().getActiveCell())));
  await shot(page, 'nr-after-down.png');
  // focusNewRow via button
  await page.getByRole('button', { name: '行を追加' }).click();
  await frames(page, 3); await sleep(300);
  console.log('after focusNewRow', JSON.stringify(await page.evaluate(() => window.__e3.grid().getActiveCell())));
  console.log('focused', await page.evaluate(() => document.activeElement && (document.activeElement.className || document.activeElement.tagName)));
  await shot(page, 'nr-focus-new-row.png');
  // type code
  await page.keyboard.type('p-900001');
  await frames(page, 2);
  await shot(page, 'nr-typing.png');
  await page.keyboard.press('Tab');
  await frames(page, 2);
  await page.keyboard.type('新規の蛍光ペン');
  await page.keyboard.press('Tab');
  await frames(page, 2); await sleep(200);
  await shot(page, 'nr-draft.png');
  console.log('rowsChangeCount before Enter', await page.evaluate(() => window.__e3.rowsChangeCount));
  console.log('rows', await page.evaluate(() => window.__e3.rows().length));
  // move to 実棚数 col: Tab across category, warehouse, location, unit, bookQty
  for (let i = 0; i < 5; i++) { await page.keyboard.press('Tab'); }
  await page.keyboard.type('12');
  await page.keyboard.press('Enter');
  await frames(page, 3); await sleep(300);
  console.log('rowsChangeCount after Enter', await page.evaluate(() => window.__e3.rowsChangeCount));
  console.log('rows', await page.evaluate(() => window.__e3.rows().length), JSON.stringify(await page.evaluate(() => window.__e3.rows().at(-1))));
  console.log('active', JSON.stringify(await page.evaluate(() => window.__e3.grid().getActiveCell())));
  console.log('changes', JSON.stringify(await changes(page)));
  await shot(page, 'nr-added.png');
  console.log('unsaved', await page.getByTestId('unsaved').textContent());
  console.log('bottom', await page.locator('.ssg-bottom-bar, [class*=bottom-bar]').first().textContent().catch(() => '?'));
  console.log(logs.filter((l) => !l.includes('vite') && !l.includes('DevTools')).join('\n'));
  await browser.close();
})();
