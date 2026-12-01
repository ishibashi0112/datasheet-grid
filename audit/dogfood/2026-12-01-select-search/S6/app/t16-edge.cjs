const { open, shot, cellLocator, editorState } = require('./lib.cjs');
const url = process.argv[2] ?? 'http://localhost:5616/';
(async () => {
  const { browser, page, logs } = await open(url, { viewport: { width: 700, height: 700 } });
  const box = () => page.evaluate(() => { const p = document.querySelector('.ssg-select-editor-popover'); const e = document.querySelector('.ssg-cell-editor'); const r = (el) => { if (!el) return null; const b = el.getBoundingClientRect(); return [Math.round(b.left), Math.round(b.top), Math.round(b.right), Math.round(b.bottom)]; }; return { pop: r(p), ed: r(e), vw: innerWidth, sw: document.documentElement.scrollWidth }; });
  // 単位の列(72px)を右端に寄せる
  const unit = await cellLocator(page, 'r1', 'unit');
  await unit.scrollIntoViewIfNeeded();
  await page.mouse.move(400, 400);
  // 右端に来るまで横に送る
  for (let i = 0; i < 30; i++) {
    const b = await unit.boundingBox();
    if (!b || b.x + b.width >= 640) break;
    await page.mouse.wheel(-20, 0);
    await page.waitForTimeout(30);
  }
  await unit.click();
  await page.keyboard.press('F2');
  await page.waitForTimeout(300);
  const a = await box();
  console.log('unit near right edge', JSON.stringify(a), await shot(page, '16-right-edge'));
  await page.keyboard.press('Escape');
  // 部品の列(220px)を右端に
  const part = await cellLocator(page, 'r2', 'partCode');
  await part.click();
  await page.keyboard.type('m8');
  await page.waitForTimeout(300);
  console.log('part', JSON.stringify(await box()), await shot(page, '16-part-700'));
  await browser.close();
})();
