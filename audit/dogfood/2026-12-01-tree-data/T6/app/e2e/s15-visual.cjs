// 15. 見た目(2 倍): 字下げ・印・葉のそろい・薄い文字の親・親の木の列のエディタ
const { launch, shot, cellBox } = require('./lib.cjs');
(async () => {
  const { browser, page } = await launch({ query: '?initial=off&depth=all', scale: 2, viewport: { width: 900, height: 600 } });
  await page.evaluate(() => window.__grid.setScrollPosition({ top: 36 * 2 }));
  await page.waitForTimeout(300);
  await page.screenshot({ path: __dirname + '/../../shots/s15-indent-2x.png', clip: { x: 0, y: 90, width: 520, height: 330 } });
  // 字下げの測定: 同じ深さの親と葉の文字の左端
  const m = await page.evaluate(() => {
    const out = [];
    for (const row of [...document.querySelectorAll('.ssg-body-row[data-pane="center"]')].slice(0, 12)) {
      const cell = row.querySelector('.ssg-tree-cell');
      const span = cell.querySelector(':scope > span:not(.ssg-tree-indent)');
      const t = cell.querySelector('.ssg-tree-toggle');
      out.push(`${row.dataset.ssgTreeLevel}:${t ? '印' : '葉'}:文字 ${Math.round(span.getBoundingClientRect().left - cell.getBoundingClientRect().left)}px${t ? ` 印 ${Math.round(t.getBoundingClientRect().left - cell.getBoundingClientRect().left)}-${Math.round(t.getBoundingClientRect().right - cell.getBoundingClientRect().left)}` : ''}`);
    }
    return out;
  });
  console.log('字下げ:', m.join(' | '));
  // 絞り込み(薄い文字の親)
  await page.getByPlaceholder('グローバルフィルター').fill('開発第二部一課');
  await page.waitForTimeout(800);
  await page.screenshot({ path: __dirname + '/../../shots/s15-unmatched-2x.png', clip: { x: 0, y: 40, width: 900, height: 330 } });
  const col = await page.evaluate(() => {
    const um = document.querySelector('.ssg-body-row--tree-unmatched [data-ssg-col-key="name"]');
    const ok = document.querySelector('.ssg-body-row[data-pane="center"]:not(.ssg-body-row--tree-unmatched) [data-ssg-col-key="name"]');
    return { unmatched: um && getComputedStyle(um).color, matched: ok && getComputedStyle(ok).color, unmatchedSalary: getComputedStyle(document.querySelector('.ssg-body-row--tree-unmatched [data-ssg-col-key="salary"]')).color };
  });
  console.log('文字の色:', JSON.stringify(col));
  await page.getByPlaceholder('グローバルフィルター').fill('');
  await page.waitForTimeout(800);
  // 親の木の列を編集
  await page.evaluate(() => window.__grid.setScrollPosition({ top: 0 }));
  await page.waitForTimeout(300);
  const k = await page.evaluate(() => document.querySelector('.ssg-body-row[data-pane="center"][data-row-index="2"]').dataset.rowKey);
  const b = await cellBox(page, k, 'name');
  await page.mouse.dblclick(b.x + b.width - 30, b.y + b.height / 2);
  await page.waitForTimeout(300);
  await page.screenshot({ path: __dirname + '/../../shots/s15-edit-parent-2x.png', clip: { x: 0, y: b.y - 40, width: 420, height: 110 } });
  const g = await page.evaluate(() => {
    const input = document.querySelector('.ssg-cell-editor-input');
    const editor = input?.closest('.ssg-cell-editor') ?? input;
    const t = document.querySelector('.ssg-body-row[data-pane="center"][data-row-index="2"] .ssg-tree-toggle');
    const cs = getComputedStyle(input);
    return { editorLeft: editor.getBoundingClientRect().left, inputLeft: input.getBoundingClientRect().left, inputPadL: cs.paddingLeft, inputBorder: cs.borderLeftWidth, toggle: [t.getBoundingClientRect().left, t.getBoundingClientRect().right], text: document.querySelector('.ssg-body-row[data-pane="center"][data-row-index="2"] .ssg-tree-cell > span:last-child')?.getBoundingClientRect().left };
  });
  console.log('親のエディタ:', JSON.stringify(g));
  await page.keyboard.press('Escape');
  // 葉の編集
  const k2 = await page.evaluate(() => [...document.querySelectorAll('.ssg-body-row[data-pane="center"]')].find((r) => !r.querySelector('.ssg-tree-toggle')).dataset.rowKey);
  const b2 = await cellBox(page, k2, 'name');
  await page.mouse.dblclick(b2.x + b2.width - 30, b2.y + b2.height / 2);
  await page.waitForTimeout(300);
  const g2 = await page.evaluate((k2) => {
    const input = document.querySelector('.ssg-cell-editor-input');
    const span = document.querySelector(`.ssg-body-row[data-pane="center"][data-row-key="${k2}"] .ssg-tree-cell > span:last-child`);
    return { inputLeft: input.getBoundingClientRect().left, padL: getComputedStyle(input).paddingLeft, textLeft: span?.getBoundingClientRect().left };
  }, k2);
  console.log('葉のエディタ:', JSON.stringify(g2));
  await page.screenshot({ path: __dirname + '/../../shots/s15-edit-leaf-2x.png', clip: { x: 0, y: b2.y - 40, width: 420, height: 110 } });
  await browser.close();
})();
