// Click a body cell by view row index and column key (real mouse click)
async function cellBox(page, viewRow, key) {
  const colIndex = await page.evaluate((k) => window.__grid.getColIndex(k), key);
  await page.evaluate(([r, c]) => window.__grid.scrollToCell(r, c), [viewRow, colIndex]);
  await page.waitForTimeout(250);
  const box = await page.evaluate(([r, c]) => {
    const rowEls = [...document.querySelectorAll(`[role="row"][aria-rowindex="${r}"]`)];
    for (const re of rowEls) { const cell = re.querySelector(`[aria-colindex="${c}"]`); if (cell) { const b = cell.getBoundingClientRect(); return { x: b.x, y: b.y, width: b.width, height: b.height }; } }
    return null;
  }, [viewRow + 4, colIndex + 2]);
  return box;
}
async function clickCell(page, viewRow, key, opts) {
  const b = await cellBox(page, viewRow, key);
  if (!b) throw new Error(`cell not found ${viewRow} ${key}`);
  await page.mouse.click(b.x + b.width / 2, b.y + b.height / 2, opts);
  await page.waitForTimeout(120);
  return b;
}
module.exports = { cellBox, clickCell };
