// When do the rows actually change after typing / Enter in a field, vs. the filter popover / applyState?
const { open, field } = require('./lib.cjs');
async function watch(page, label, action) {
  await page.evaluate(() => {
    window.__t = { start: 0, marks: [] };
    const first = () => document.querySelector('.ssg-body-row [data-row-key], [data-row-key]')?.getAttribute('data-row-key');
    let lastCount = window.__hf2.grid.getRowCounts().shown;
    let lastStateKey = JSON.stringify(window.__hf2.grid.getState().filters.columnFilters);
    let lastFirst = first();
    const tick = () => {
      if (!window.__t.start) return requestAnimationFrame(tick);
      const now = performance.now() - window.__t.start;
      const c = window.__hf2.grid.getRowCounts().shown;
      const s = JSON.stringify(window.__hf2.grid.getState().filters.columnFilters);
      const f = first();
      if (c !== lastCount) { window.__t.marks.push(`count ${lastCount}->${c} @${now.toFixed(0)}ms`); lastCount = c; }
      if (s !== lastStateKey) { window.__t.marks.push(`state changed @${now.toFixed(0)}ms`); lastStateKey = s; }
      if (f !== lastFirst) { window.__t.marks.push(`first row ${lastFirst}->${f} @${now.toFixed(0)}ms`); lastFirst = f; }
      if (now < 2000) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });
  await action(() => page.evaluate(() => { window.__t.start = performance.now(); }));
  await page.waitForTimeout(2200);
  console.log(label, JSON.stringify(await page.evaluate(() => window.__t.marks)));
}
(async () => {
  const { browser, page, logs } = await open('/orders');
  await page.click('[data-testid=clear]');
  await page.waitForTimeout(500);
  const cust = field(page, 'customer').locator('input');
  await cust.click();
  await watch(page, 'field: type "acme" then Enter (start at Enter)', async (go) => {
    await page.keyboard.type('acme', { delay: 30 });
    await go();
    await page.keyboard.press('Enter');
  });
  await page.keyboard.press('Control+A'); await page.keyboard.press('Backspace'); await page.keyboard.press('Enter');
  await page.waitForTimeout(1500);
  await watch(page, 'field: type "globex" no Enter (start at last key)', async (go) => {
    await page.keyboard.type('globe', { delay: 30 });
    await go();
    await page.keyboard.type('x');
  });
  await page.keyboard.press('Control+A'); await page.keyboard.press('Backspace'); await page.keyboard.press('Enter');
  await page.waitForTimeout(1500);
  await watch(page, 'amount field: >1000 Enter', async (go) => {
    await field(page, 'amount').locator('input').click();
    await page.keyboard.type('>1000');
    await go();
    await page.keyboard.press('Enter');
  });
  await page.click('[data-testid=clear]');
  await page.waitForTimeout(1500);
  await watch(page, 'applyState text', async (go) => {
    await go();
    await page.evaluate(() => window.__hf2.grid.applyState({ filters: { columnFilters: { customer: { kind: 'text', value: 'initech' } } } }));
  });
  await page.click('[data-testid=clear]');
  await page.waitForTimeout(1500);
  await watch(page, 'applyState number', async (go) => {
    await go();
    await page.evaluate(() => window.__hf2.grid.applyState({ filters: { columnFilters: { amount: { kind: 'number', raw: '>1000', parsed: { mode: 'comparison', operator: '>', value: 1000 } } } } }));
  });
  console.log(logs.filter((l) => !l.includes('DevTools') && !l.includes('HMR')).join('\n'));
  await browser.close();
})();
