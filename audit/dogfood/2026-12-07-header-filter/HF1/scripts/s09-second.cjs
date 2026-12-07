const L = require('./lib.cjs');
const dumpPop = (page) => page.evaluate(() => {
  const d = document.querySelector('.ssg-filter-popover');
  if (!d) return null;
  return [...d.querySelectorAll('select, input, button, [role="radio"], [role="radiogroup"], label')].filter(e=>e.offsetParent!==null).slice(0, 40).map((e) => `${e.tagName}.${(e.className||'').toString().split(' ')[0]} ${e.getAttribute('aria-label')||''} "${(e.textContent||'').trim().slice(0,20)}" ${e.tagName==='SELECT'?'='+e.value+' ['+[...e.options].map(o=>o.value).join(',')+']':''}${e.tagName==='INPUT'?'='+e.value+' type='+e.type:''}`);
});
(async () => {
  const { browser, page, logs } = await L.open({ query: '?motion=off' });
  await L.input(page, 'price').click();
  await page.keyboard.press('Alt+ArrowDown');
  await page.waitForTimeout(500);
  console.log(JSON.stringify(await dumpPop(page), null, 1));
  await page.screenshot({ path: '../shots/09a-price-popover.png' });
  await browser.close();
})();
