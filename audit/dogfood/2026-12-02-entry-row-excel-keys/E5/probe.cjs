const { open } = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await open(process.argv[2] || '');
  await page.screenshot({ path: 'shots/01-initial.png' });
  const info = await page.evaluate(() => {
    const root = document.querySelector('.ssg-root');
    const rows = [...document.querySelectorAll('.ssg-body-row')].slice(0, 3).map((r) => r.outerHTML.slice(0, 600));
    const hdr = [...document.querySelectorAll('[class*=row-header]')].slice(0, 3).map((r) => r.outerHTML.slice(0, 400));
    return { rows, hdr, rootAttrs: root && [...root.attributes].map((a) => a.name + '=' + a.value) };
  });
  console.log(JSON.stringify(info, null, 1));
  console.log(logs.join('\n'));
  await browser.close();
})();
