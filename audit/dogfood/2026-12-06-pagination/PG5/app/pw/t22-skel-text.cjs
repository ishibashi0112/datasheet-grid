const { open } = require('./common.cjs');
(async () => {
  for (const base of ['http://localhost:5685', 'http://localhost:5695']) {
    const { browser, page } = await open(`${base}/?delay=2000&savefail=0`);
    await page.waitForTimeout(400);
    console.log(base, JSON.stringify(await page.evaluate(() => ({ pager: document.querySelector('.ssg-pager')?.textContent, pagerButtons: [...document.querySelectorAll('.ssg-pager button')].map((b) => `${b.getAttribute('aria-label')}${b.disabled ? '(disabled)' : ''}`), topChips: document.querySelector('.ssg-top-bar')?.textContent?.slice(0, 40) ?? [...document.querySelectorAll('[class*="chip"]')].slice(0, 2).map((c) => c.textContent), bottomLeft: document.querySelector('.ssg-bottom-bar')?.textContent?.slice(0, 30), pageSizeSelectDisabled: document.querySelector('.ssg-pager-size-select')?.disabled }))));
    await browser.close();
  }
})();
