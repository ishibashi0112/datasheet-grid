const { open } = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await open();
  const info = await page.evaluate(() => {
    const rows = [...document.querySelectorAll('.ssg-body-row')].slice(0, 3);
    return rows.map(r => [...r.attributes].map(a => a.name + '=' + a.value).join(' ') + '\n  ' + [...r.children].slice(0,3).map(c => [...c.attributes].map(a=>a.name+'='+a.value).join(' ')).join('\n  '));
  });
  console.log(info.join('\n'));
  await browser.close();
})();
