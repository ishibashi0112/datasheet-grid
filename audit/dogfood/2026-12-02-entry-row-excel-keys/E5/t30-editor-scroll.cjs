// 入力行で編集中にスクロール(エディタの位置・打ちかけの文字)
const { open, rowsLen } = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await open(process.argv[2] || '?rows=3000');
  await page.click('#btn-add'); await page.keyboard.type('e-1'); await page.keyboard.press('Tab');
  await page.keyboard.press('Enter'); await page.keyboard.insertText('打ちかけ');
  const pos = () => page.evaluate(() => {
    const ed = document.querySelector('.ssg-cell-editor-input, .ssg-cell-editor');
    const cellEl = document.querySelector('.ssg-body-row--new[data-pane=center] [data-ssg-col-key=name]');
    const e = ed?.getBoundingClientRect(); const c = cellEl?.getBoundingClientRect();
    return { editor: e && [Math.round(e.top), Math.round(e.left)], cell: c && [Math.round(c.top), Math.round(c.left)], value: ed?.value, focus: document.activeElement?.className };
  });
  console.log('start', JSON.stringify(await pos()));
  const box = await page.locator('.ssg-scroll-container').boundingBox();
  await page.mouse.move(box.x + 400, box.y + 200);
  await page.mouse.wheel(0, -100); await page.waitForTimeout(300);
  console.log('wheel -100', JSON.stringify(await pos()));
  await page.screenshot({ path: 'shots/t30-editor-scrolled.png' });
  await page.mouse.wheel(0, -3000); await page.waitForTimeout(300);
  console.log('wheel -3000', JSON.stringify(await pos()));
  await page.mouse.wheel(0, 5000); await page.waitForTimeout(300);
  console.log('back to bottom', JSON.stringify(await pos()), 'state', await page.evaluate(() => document.querySelector('.ssg-body-row--new[data-pane=left]')?.getAttribute('data-ssg-new-row')));
  await page.keyboard.insertText('続き'); await page.keyboard.press('Enter'); await page.waitForTimeout(200);
  console.log('after Enter rows', await rowsLen(page), 'last', JSON.stringify(await page.evaluate(() => { const r = window.__e5.rows().at(-1); return [r.code, r.name]; })));
  await page.screenshot({ path: 'shots/t30-after.png' });
  if (logs.length) console.log(logs.map((l) => l.split('\n')[0].slice(0, 200)).join('\n'));
  await browser.close();
})();
