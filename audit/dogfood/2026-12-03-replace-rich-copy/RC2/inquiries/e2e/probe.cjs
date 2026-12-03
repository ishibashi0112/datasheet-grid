const { open, shot, cellLocator } = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await open('/');
  const c = await cellLocator(page, 'INQ-00003', 'customer');
  await c.click();
  const prevented = await page.evaluate(() => new Promise((resolve) => {
    window.addEventListener('keydown', (e) => { if (e.key === 'h') setTimeout(() => resolve(e.defaultPrevented)); }, { once: true });
  }).then((v) => v) && null);
  await page.keyboard.press('Control+h');
  await page.waitForTimeout(400);
  const info = await page.evaluate(() => {
    const bar = document.querySelector('.ssg-find-bar');
    return { html: bar ? bar.outerHTML : null, active: document.activeElement && (document.activeElement.className + ' ' + document.activeElement.getAttribute('aria-label')) };
  });
  console.log(info.html);
  console.log('active:', info.active);
  await page.keyboard.type('Yamada');
  await page.waitForTimeout(600);
  await shot(page, 'probe-replace.png', { clip: { x: 0, y: 0, width: 1400, height: 400 } });
  await shot(page, 'probe-replace-2x.png', { clip: { x: 900, y: 100, width: 500, height: 160 } });
  console.log(await page.evaluate(() => document.querySelector('.ssg-find-bar').outerHTML));
  console.log(logs.join('\n'));
  await browser.close();
})();
