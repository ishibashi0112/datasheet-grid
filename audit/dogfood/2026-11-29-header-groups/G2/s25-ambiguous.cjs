const { open } = require('./lib.cjs');
(async () => {
  const { browser, page, logs, shot } = await open();
  const g = (fn) => page.evaluate((fn) => new Function('grid', fn)(window.__grid), fn);
  await g(`grid.applyState({ sort: [{ columnKey: 'q2Var', direction: 'desc' }], filters: { columnFilters: { q3Budget: { kind: 'number', raw: '>=50000', parsed: { mode: 'comparison', operator: '>=', value: 50000 } }, q1Var: { kind: 'number', raw: '<0', parsed: { mode: 'comparison', operator: '<', value: 0 } } } } })`);
  await page.waitForTimeout(500);
  console.log('state', JSON.stringify((await g('return grid.getState()')).filters), JSON.stringify((await g('return grid.getState()')).sort));
  console.log('top bar text:', await page.locator('.ssg-root').evaluate((r) => r.textContent.slice(0, 120)));
  console.log('top bar:', await page.locator('.ssg-root').evaluate((r) => r.querySelector('[class*="top-bar"], [class*="topbar"]')?.textContent));
  await shot('25-sort-filter-summary');
  // open tool panel filters tab via the Filter chip
  const chip = page.locator('.ssg-root button, .ssg-root [role="button"]', { hasText: /^Filter:/ }).first();
  if (await chip.count()) { await chip.click(); await page.waitForTimeout(500); }
  await shot('25-filters-panel');
  const dlg = page.locator('[role="dialog"]').first();
  if (await dlg.count()) console.log('panel text:', (await dlg.textContent()).slice(0, 400));
  const sortTab = page.locator('[role="dialog"] [role="tab"]', { hasText: 'Sort' });
  if (await sortTab.count()) { await sortTab.click(); await page.waitForTimeout(300); console.log('sort tab:', (await dlg.textContent()).slice(0, 300)); await shot('25-sort-panel'); }
  console.log(logs.filter((l) => !l.includes('[vite]') && !l.includes('DevTools')).join('\n'));
  await browser.close();
})();
