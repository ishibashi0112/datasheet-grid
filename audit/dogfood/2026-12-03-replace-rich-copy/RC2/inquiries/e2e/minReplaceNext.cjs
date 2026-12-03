const { chromium } = require('playwright');
(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage();
  await page.goto('http://localhost:3662/min', { waitUntil: 'networkidle' });
  await page.waitForSelector('.ssg-body-cell');
  const r = await page.evaluate(async () => {
    const h = globalThis.__min.handle();
    h.openFind({ query: 'Acme Corp.', replace: true });
    const first = h.replaceNext('Acme Inc.');
    await new Promise((res) => requestAnimationFrame(() => res()));
    const afterRaf = h.replaceNext('Acme Inc.');
    await new Promise((res) => setTimeout(res, 100));
    const after100 = h.replaceNext('Acme Inc.');
    return { first, afterRaf, after100 };
  });
  console.log(r);
  await browser.close();
})();
