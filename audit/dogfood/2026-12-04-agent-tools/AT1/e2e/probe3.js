const { open } = require('./lib');
(async () => {
  const { browser, page, logs } = await open();
  const html = await page.evaluate(() => {
    const h = [...document.querySelectorAll('[role="columnheader"]')].find((e) => e.textContent.includes('品名'));
    return h.outerHTML.slice(0, 2500);
  });
  console.log(html);
  console.log(await page.evaluate(() => window.__log.filter((e) => e.kind === 'agentTools').length));
  await browser.close();
})();
