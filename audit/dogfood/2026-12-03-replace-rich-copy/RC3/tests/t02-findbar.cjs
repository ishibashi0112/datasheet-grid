const { open, shot } = require('./lib.cjs');
(async () => {
  const url = process.argv[2] ?? 'http://localhost:5663/';
  const { browser, page, logs } = await open(url);
  const cell = page.locator('[data-row-key="3"] [data-ssg-col-key="maker"]').first();
  await cell.click();
  await page.keyboard.press('Control+h');
  await page.waitForTimeout(300);
  await shot(page, '02-findbar-open');
  const bar = await page.evaluate(() => {
    const bar = document.querySelector('.ssg-find-bar');
    if (!bar) return null;
    const els = [...bar.querySelectorAll('input,button,[role],label,[aria-live]')].map((e) => ({ tag: e.tagName, type: e.getAttribute('type'), cls: e.className, aria: e.getAttribute('aria-label'), role: e.getAttribute('role'), live: e.getAttribute('aria-live'), text: e.textContent?.trim().slice(0, 40), ph: e.getAttribute('placeholder'), disabled: e.hasAttribute('disabled') }));
    return { html: bar.outerHTML.slice(0, 3000), els, focus: document.activeElement?.outerHTML.slice(0, 200) };
  });
  console.log(JSON.stringify(bar, null, 1));
  await page.keyboard.type('(株)');
  await page.waitForTimeout(1500);
  await shot(page, '02-findbar-query');
  const status = await page.evaluate(() => document.querySelector('.ssg-find-bar')?.textContent);
  console.log('status:', status, '| label:', await page.locator('[data-testid=find-label]').textContent());
  console.log(logs.join('\n'));
  await browser.close();
})();
