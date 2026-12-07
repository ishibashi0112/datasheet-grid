const L = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await L.open({ query: '?motion=off' });
  await page.evaluate(() => window.__grid.applyState({ filters: { columnFilters: {
    name: { kind: 'text', value: '六角', mode: 'startsWith' },
    price: { kind: 'numberSet', condition: { mode: 'comparison', operator: '<', value: 100 }, set: { mode: 'exclude', values: ['9'] }, second: { join: 'or', condition: { mode: 'comparison', operator: '>', value: 800 } } },
    stock: { kind: 'number', raw: '', parsed: { mode: 'comparison', operator: '>=', value: 100 } },
    code: { kind: 'textSet', condition: { mode: 'contains', value: 'BT' }, set: null, second: { join: 'and', condition: { mode: 'endsWith', value: '1' } } },
    arrival: { kind: 'dateSet', condition: { mode: 'preset', preset: 'thisMonth' }, set: null },
    memo: { kind: 'text', value: '', mode: 'blank' },
  } } }));
  await page.waitForTimeout(500);
  console.log('state', JSON.stringify((await L.filters(page)).columnFilters));
  console.log('count', (await L.counts(page)).shown);
  const hf = await page.evaluate(() => [...document.querySelectorAll('.ssg-header-filter-cell')].map((c) => c.getAttribute('data-ssg-header-filter-key') + ': ' + (c.querySelector('.ssg-header-filter-summary')?.textContent || c.querySelector('input')?.value || '') + (c.hasAttribute('data-ssg-filter-active') ? ' *' : '')));
  console.log(hf.join('\n'));
  await page.screenshot({ path: '../shots/12a-applystate-summaries.png', clip: { x: 0, y: 120, width: 1440, height: 200 } });
  await page.evaluate(() => window.__grid.openFilterManager());
  await page.waitForTimeout(800);
  const panel = await page.evaluate(() => {
    const d = [...document.querySelectorAll('[role="dialog"]')].map((d) => d.innerText).join('\n----\n');
    return d;
  });
  console.log('PANEL:\n' + panel.slice(0, 1500));
  await page.screenshot({ path: '../shots/12b-filter-manager.png' });
  console.log(logs.filter((l) => !l.includes('vite') && !l.includes('DevTools')));
  await browser.close();
})();
