const { open, shot, BASE, interesting } = require('./helpers.cjs');
(async () => {
  const { browser, page, logs } = await open();
  await page.goto(BASE + '/?page=3');
  await page.waitForSelector('.ssg-pager');
  await page.waitForTimeout(2000);
  const info = await page.evaluate(() => {
    const nav = document.querySelector('nav.ssg-pager');
    return {
      url: location.search,
      pageInfo: window.__grid?.getPageInfo(),
      navText: nav?.textContent,
      navLabel: nav?.getAttribute('aria-label'),
      buttons: [...document.querySelectorAll('.ssg-pager-button')].map((b) => ({ t: b.textContent, label: b.getAttribute('aria-label'), title: b.getAttribute('title'), cur: b.getAttribute('aria-current'), dis: b.disabled })),
      size: document.querySelector('.ssg-pager-size')?.textContent,
      firstRows: [...document.querySelectorAll('[role="row"][aria-rowindex]')].slice(0, 5).map((r) => r.getAttribute('aria-rowindex') + ':' + r.textContent.slice(0, 40)),
      bottomBar: document.querySelector('.ssg-root')?.querySelector('[class*="bottom"]')?.textContent,
      log: window.__log,
    };
  });
  console.log(JSON.stringify(info, null, 1));
  await shot(page, 'main-page3.png');
  console.log('--- console ---');
  console.log(interesting(logs).join('\n'));
  await browser.close();
})();
