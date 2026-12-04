const { open, barText, shot, myDiff } = require('./common');
(async () => {
  const { browser, page, logs } = await open('/');
  const html = await page.evaluate(() => {
    const row = document.querySelector('.ssg-body-row--unsaved');
    const rh = document.querySelector('.ssg-row-header-cell--unsaved');
    const deco = document.querySelector('.ssg-range-decoration');
    const bar = document.querySelector('.ssg-bar-chip--diff')?.parentElement;
    return { row: row?.outerHTML.slice(0, 1500), rh: rh?.outerHTML.slice(0, 400), deco: deco?.outerHTML.slice(0, 600), decoParent: deco?.parentElement?.className, bar: bar?.outerHTML.slice(0, 1500) };
  });
  console.log(JSON.stringify(html, null, 1));
  console.log('bar:', await barText(page));
  console.log('mine:', JSON.stringify(await myDiff(page)));
  await shot(page, 'main-initial');
  console.log(logs.join('\n'));
  await browser.close();
})();
