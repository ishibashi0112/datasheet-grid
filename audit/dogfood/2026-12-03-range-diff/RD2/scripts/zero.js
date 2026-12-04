const { open, shot } = require('./common');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
(async () => {
  const { browser, page, logs } = await open('/');
  await page.selectOption('[data-testid=mode]', 'saved');
  await page.click('[data-testid=changedOnly]');
  await sleep(600);
  console.log('zero changedOnly body text:', JSON.stringify(await page.evaluate(() => document.querySelector('.ssg-root').innerText.replace(/\s+/g, ' ').slice(0, 300))));
  await shot(page, 'zero-changedOnly');
  console.log(logs.join('\n'));
  await browser.close();
})();
