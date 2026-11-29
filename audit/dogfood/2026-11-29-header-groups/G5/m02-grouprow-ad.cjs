const { open } = require('./lib.cjs');
const url = process.argv[2] || 'http://127.0.0.1:5605/min.html?case=grouping';
(async () => {
  const { browser, page, logs } = await open({ url, viewport: { width: 900, height: 600 } });
  await page.focus('.ssg-bar-input');
  await page.keyboard.press('Tab');
  const out = [];
  for (const k of ['ArrowDown', 'ArrowRight', 'ArrowDown', 'ArrowUp']) {
    await page.keyboard.press(k);
    await page.waitForTimeout(250);
    out.push(await page.evaluate((k) => {
      const id = document.querySelector('.ssg-shell').getAttribute('aria-activedescendant');
      const el = id && document.getElementById(id);
      const ov = document.querySelector('.ssg-active-cell-overlay')?.getBoundingClientRect();
      return `${k}: ad=${id} ${el ? `${el.getAttribute('role')} "${el.textContent.trim()}"` : ''} overlay=${ov ? Math.round(ov.x) + ',' + Math.round(ov.y) : '-'}`;
    }, k));
  }
  console.log(out.join('\n'));
  await browser.close();
})();
