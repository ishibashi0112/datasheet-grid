const { open, counts, filters, field, expected } = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await open('/orders');
  await page.click('[data-testid=clear]');
  await page.getByLabel('Condition buttons').check();
  await page.waitForTimeout(400);
  const ops = await page.evaluate(() => [...document.querySelectorAll('.ssg-header-filter-cell')].map((c) => {
    const op = c.querySelector('.ssg-header-filter-operator');
    return c.getAttribute('data-ssg-header-filter-key') + ' => ' + (op ? `${op.tagName} text="${op.textContent}" aria="${op.getAttribute('aria-label')}" tip="${op.getAttribute('data-ssg-tooltip')}" opts=${op.tagName === 'SELECT' ? [...op.options].map((o) => o.value + ':' + o.textContent).join(',') : ''}` : '(none)') + ' | placeholder=' + (c.querySelector('input')?.placeholder ?? '');
  }));
  console.log(ops.join('\n'));
  await page.screenshot({ path: 'shots/11-operators.png', clip: { x: 0, y: 90, width: 1280, height: 200 } });
  // click the amount operator
  const op = field(page, 'amount').locator('.ssg-header-filter-operator');
  await op.click();
  await page.waitForTimeout(400);
  const list = await page.evaluate(() => {
    const m = document.querySelector('[role=listbox], [role=menu], .ssg-menu-panel, .ssg-popover');
    return m ? m.outerHTML.slice(0, 1500) : null;
  });
  console.log('LIST', list);
  await page.screenshot({ path: 'shots/11-operator-list.png', clip: { x: 300, y: 90, width: 700, height: 450 } });
  console.log(logs.filter((l) => !l.includes('DevTools') && !l.includes('HMR')).join('\n'));
  await browser.close();
})();
