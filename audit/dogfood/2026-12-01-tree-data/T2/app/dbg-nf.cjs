const L = require('./lib.cjs');
const mk = (id, parentId, name, kind) => ({ id, parentId, name, kind, ext: kind === 'file' ? 'txt' : '', size: kind === 'file' ? 100 : null, type: kind === 'file' ? 'テキスト' : 'フォルダ', modifiedAt: Date.now(), owner: '佐藤' });
(async () => {
  const { browser, page, logs } = await L.open('?arrive=0');
  const homeId = await page.evaluate(() => window.__t2.rows().find((r) => r.name === 'ホーム' && !r.parentId).id);
  await page.evaluate(([h, rows]) => window.__addRows(rows), [homeId, [mk('nf', homeId, '新しいフォルダ', 'folder'), mk('nf-1', 'nf', '中のファイル.txt', 'file')]]);
  await L.settle(page, 400);
  const r = await page.evaluate(() => {
    const els = [...document.querySelectorAll('.ssg-body-row[data-pane="center"]')].slice(0, 12);
    return els.map((e) => `${e.dataset.rowIndex} ${e.dataset.rowKey} lv=${e.getAttribute('aria-level')} exp=${e.getAttribute('aria-expanded')} ${e.textContent.slice(0, 30)}`);
  });
  console.log(r.join('\n'));
  console.log('rows tail', JSON.stringify(await page.evaluate(() => window.__t2.rows().slice(-3).map((x) => [x.id, x.parentId, x.name]))));
  console.log('vi', await page.evaluate(() => [window.__t2.grid().getViewRowIndex('nf'), window.__t2.grid().getViewRowIndex('nf-1')]));
  await L.verify(page, {}, 'after add folder');
  console.log(logs.join('\n'));
  await browser.close();
})();
