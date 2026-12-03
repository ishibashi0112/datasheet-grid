const { open } = require('./lib.cjs');
(async () => {
  for (const [path, cs] of [['/', 'light'], ['/', 'dark'], ['/pinned', 'dark'], ['/pinned?pin=tags:left,approvedAt:left,attendees:right', 'light'], ['/nofeat', 'light']]) {
    const { browser, page, logs } = await open(path, { colorScheme: cs });
    await page.waitForTimeout(800);
    const bg = await page.evaluate(() => getComputedStyle(document.querySelector('.ssg-body-cell')).backgroundColor);
    console.log(path, cs, 'cell bg', bg, '| logs:', logs.length ? '\n  ' + logs.map((l) => l.slice(0, 300)).join('\n  ') : 'none');
    if (path.startsWith('/pinned?')) await page.screenshot({ path: 'shots/pinned-prod.png' });
    await browser.close();
  }
})();
