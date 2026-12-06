const L = require('./lib.cjs');
(async () => {
  const { browser, page, msgs } = await L.open(process.argv[2] || '5686', 'orders');
  await page.waitForFunction(() => !document.querySelector('.veil'));
  await page.waitForTimeout(300);
  await L.clickCell(page, 2, 'qty');
  await page.waitForTimeout(200);
  const fh = await page.evaluate(() => [...document.querySelectorAll('[class*="fill"]')].map((e) => e.className + ' ' + JSON.stringify(e.getBoundingClientRect())));
  console.log('fill', fh);
  await page.keyboard.press('Control+h');
  await page.waitForTimeout(400);
  const fb = await page.evaluate(() => {
    const bar = document.querySelector('.ssg-find-bar');
    return bar ? [...bar.querySelectorAll('input,button')].map((e) => `${e.tagName} ${e.getAttribute('aria-label')} ${e.textContent} ${e.className}`) : null;
  });
  console.log('find', fb);
  console.log(msgs);
  await browser.close();
})();
