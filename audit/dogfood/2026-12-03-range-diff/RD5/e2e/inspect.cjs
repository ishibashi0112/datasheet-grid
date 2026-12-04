const { open, shot } = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await open('http://localhost:5675/?presence=off');
  // 最初の削除の行へ
  const res = await page.evaluate(async () => {
    const app = window.__app;
    const removedKey = app.draftInfo.removed[0];
    // baseline 上の位置
    const bi = app.baseline().findIndex(r => r.id === removedKey);
    return { removedKey, bi };
  });
  console.log(res);
  // 次の変更を何度か押して削除の行まで
  for (let i = 0; i < 3; i++) { await page.click('[data-test=next]'); await page.waitForTimeout(300); }
  const dom = await page.evaluate(() => {
    const rows = [...document.querySelectorAll('.ssg-body-row')].slice(0, 3).map(r => r.outerHTML.slice(0, 1500));
    const rem = document.querySelector('.ssg-body-row--removed');
    const unsaved = document.querySelector('.ssg-body-cell--unsaved');
    const deco = document.querySelector('.ssg-range-decoration');
    return { rows, rem: rem?.outerHTML.slice(0, 2000), remHeader: document.querySelector('.ssg-row-header-cell--removed')?.outerHTML, unsaved: unsaved?.outerHTML.slice(0, 800), deco: deco?.outerHTML, decoParent: deco?.parentElement?.className, active: document.querySelector('[aria-selected=true], .ssg-body-cell--active')?.outerHTML?.slice(0,300) };
  });
  console.log(JSON.stringify(dom, null, 1));
  console.log(logs.join('\n'));
  await browser.close();
})();
