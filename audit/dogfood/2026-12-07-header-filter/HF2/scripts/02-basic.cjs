const { open, counts, filters, expected, field } = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await open('/orders');
  const out = [];
  const exp0 = await expected(page, `(r) => (r.amount != null && (r.amount < 100 || r.amount >= 5000)) && r.orderedAt >= '2026-01-01'`);
  out.push(['initial', await counts(page), 'expected', exp0]);

  // Clear filters via button, then type into Customer
  await page.click('[data-testid=clear]');
  await page.waitForTimeout(300);
  out.push(['after clear', await counts(page)]);

  const cust = field(page, 'customer').locator('input');
  await cust.click();
  await page.keyboard.type('corp', { delay: 60 });
  await page.waitForTimeout(100);
  out.push(['typed corp, 100ms', await counts(page)]);
  await page.waitForTimeout(400);
  out.push(['typed corp, 500ms', await counts(page), 'expected', await expected(page, `(r) => r.customer.toLowerCase().includes('corp')`), JSON.stringify((await filters(page)).columnFilters)]);

  // number expressions in Amount
  const amt = field(page, 'amount').locator('input');
  const cases = [
    ['>1000', `(r) => r.amount != null && r.amount > 1000`],
    ['500..2000', `(r) => r.amount != null && r.amount >= 500 && r.amount <= 2000`],
    ['!=0', `(r) => r.amount != null && r.amount !== 0`],
    ['＞＝１，０００', `(r) => r.amount != null && r.amount >= 1000`],
    ['<=99.5', `(r) => r.amount != null && r.amount <= 99.5`],
    ['5000..', `(r) => r.amount != null && r.amount >= 5000`],
    ['1,000〜2,000', `(r) => r.amount != null && r.amount >= 1000 && r.amount <= 2000`],
    ['$1,000', null],
    ['>1k', null],
    ['abc', null],
  ];
  for (const [text, pred] of cases) {
    await amt.click();
    await page.keyboard.press('Control+A');
    await page.keyboard.type(text);
    await page.keyboard.press('Enter');
    await page.waitForTimeout(150);
    const f = (await filters(page)).columnFilters.amount;
    const invalid = await amt.evaluate((el) => ({ cls: el.className, aria: el.getAttribute('aria-invalid'), title: el.getAttribute('title') || el.closest('[title]')?.getAttribute('title') }));
    const e = pred ? await expected(page, `(r) => r.customer.toLowerCase().includes('corp') && (${pred})(r)`) : null;
    out.push([`amount ${text}`, (await counts(page)).shown, 'expected', e, JSON.stringify(f), JSON.stringify(invalid)]);
  }
  // blur and see what the field shows
  await page.click('h1');
  await page.waitForTimeout(200);
  out.push(['amount after blur', await amt.inputValue()]);
  await page.screenshot({ path: 'shots/02-after-invalid-blur.png' });
  console.log(out.map((x) => x.join(' | ')).join('\n'));
  console.log(logs.filter((l) => !l.includes('DevTools') && !l.includes('HMR')).join('\n'));
  await browser.close();
})();
