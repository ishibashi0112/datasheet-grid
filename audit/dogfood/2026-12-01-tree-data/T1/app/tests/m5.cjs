const { openStatic } = require('./static.cjs');
(async () => {
  const { browser, page } = await openStatic('mini', 'dist', '?mode=tree');
  await page.locator('.ssg-body-row[data-pane="center"][data-row-key="d0"] [data-ssg-col-key="name"]').click();
  await page.keyboard.press('F2');
  await page.waitForTimeout(300);
  const r = await page.evaluate(() => {
    const a = document.activeElement; const c = document.querySelector('.ssg-body-row[data-pane="center"][data-row-key="d0"] .ssg-tree-cell');
    const t = c.querySelector('.ssg-tree-toggle').getBoundingClientRect(); const ed = a.closest('.ssg-cell-editor') || a; const e = ed.getBoundingClientRect();
    return { toggle: [t.left, t.right], editorBox: [e.left, e.right], input: [a.getBoundingClientRect().left], pad: getComputedStyle(a).paddingLeft, border: getComputedStyle(a).borderLeftWidth + ' ' + getComputedStyle(a).borderLeftColor, bg: getComputedStyle(a).backgroundColor };
  });
  console.log(JSON.stringify(r));
  const c = await page.locator('.ssg-body-row[data-pane="center"][data-row-key="d0"] .ssg-tree-cell').boundingBox();
  await page.screenshot({ path: '../../shots/37-mini-editor.png', clip: { x: c.x - 4, y: c.y - 4, width: c.width + 8, height: c.height + 8 } });
  await browser.close();
})();
