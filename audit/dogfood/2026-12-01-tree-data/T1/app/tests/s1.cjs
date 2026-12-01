const L = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await L.open();
  let r = await L.check(page, '初期表示');
  // 構造のまとめ
  const s = await page.evaluate(() => {
    const rows = window.__app.rows();
    const ids = new Set(rows.map((r) => r.parentId).filter(Boolean));
    return { total: rows.length, parents: ids.size, leaves: rows.filter((r) => !ids.has(r.id)).length };
  });
  console.log('データ', s);
  // バーの件数
  console.log('バー', await page.locator('.ssg-bottom-bar, [class*="bottom-bar"]').first().innerText().catch(() => '?'));
  // 印を押して開く(第一課)
  const t = page.locator('.ssg-body-row[data-pane="center"][data-row-key="sales-d1-s1"] .ssg-tree-toggle');
  await t.click();
  await page.waitForTimeout(500);
  r = await L.check(page, '第一課を開いた');
  const ev = await page.evaluate(() => window.__app.grid().getState().closedTreeRows.length);
  console.log('closedTreeRows', ev);
  await L.shot(page, '02-open-s1.png');
  // 末端(Aチーム)の予算を直す
  const before = await page.evaluate(() => {
    const t = (k) => document.querySelector(`.ssg-body-row[data-pane="center"][data-row-key="${k}"] [data-ssg-col-key="budget"]`)?.textContent;
    const tot = document.querySelector('.ssg-total-row[data-pane="center"] [data-ssg-col-key="budget"], .ssg-total-row [data-ssg-col-key="budget"]')?.textContent;
    return { team: t('sales-d1-s1-t1'), s1: t('sales-d1-s1'), d1: t('sales-d1'), corp: t('corp'), tot };
  });
  console.log('before', before);
  await L.clickCell(page, 'sales-d1-s1-t1', 'budget');
  await page.keyboard.type('12345000');
  await page.keyboard.press('Enter');
  await page.waitForTimeout(400);
  const after = await page.evaluate(() => {
    const t = (k) => document.querySelector(`.ssg-body-row[data-pane="center"][data-row-key="${k}"] [data-ssg-col-key="budget"]`)?.textContent;
    const tot = document.querySelector('.ssg-total-row [data-ssg-col-key="budget"]')?.textContent;
    return { team: t('sales-d1-s1-t1'), s1: t('sales-d1-s1'), d1: t('sales-d1'), corp: t('corp'), tot, ac: window.__app.grid().getActiveCell() };
  });
  console.log('after', after);
  r = await L.check(page, '予算を直した後');
  // 合計行の期待
  const totExp = r.rows.filter((x) => !r.rows.some((y) => y.parentId === x.id)).reduce((a, x) => a + (x.budget ?? 0), 0);
  console.log('合計行の期待', L.yen(totExp));
  await L.shot(page, '03-edited.png');
  console.log('unsaved', await page.evaluate(() => window.__app.grid().getChanges()));
  console.log(logs.join('\n'));
  await browser.close();
})();
