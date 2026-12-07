const L = require('./lib.cjs');
const dumpPop = (page) => page.evaluate(() => {
  const d = document.querySelector('.ssg-filter-popover');
  if (!d) return null;
  return [...d.querySelectorAll('select, input, button, [role="radio"], [role="radiogroup"], label, [role="group"]')].filter(e=>e.offsetParent!==null && !(e.tagName==='LABEL' && e.className.includes('option')) && !(e.type==='checkbox')).slice(0, 30).map((e) => `${e.tagName}.${(e.className||'').toString().split(' ')[0]} ${e.getAttribute('aria-label')||''} ${e.getAttribute('aria-checked')||e.getAttribute('aria-pressed')||''} "${(e.textContent||'').trim().slice(0,20)}" ${e.tagName==='SELECT'?'='+e.value+' ['+[...e.options].map(o=>o.value).join(',')+']':''}${e.tagName==='INPUT'?'='+e.value+' type='+e.type+(e.checked?' checked':''):''}`);
});
(async () => {
  const { browser, page, logs } = await L.open({ query: '?motion=off' });
  await L.input(page, 'price').click();
  await page.keyboard.press('Alt+ArrowDown');
  await page.waitForTimeout(500);
  const pop = page.locator('.ssg-filter-popover');
  await pop.locator('select.ssg-filter-select').first().selectOption('lt');
  await pop.locator('input[aria-label="条件の値"]').first().fill('1000');
  await pop.locator('button.ssg-filter-add-cond').click();
  await page.waitForTimeout(200);
  console.log(JSON.stringify(await dumpPop(page), null, 1));
  await page.screenshot({ path: '../shots/09b-price-2cond.png' });
  await browser.close();
})();
