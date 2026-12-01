const { open, shot, cellLocator, rowOf, editorState } = require('./lib.cjs');
const url = process.argv[2] ?? 'http://localhost:5616/';
const tag = process.argv[3] ?? 'search';
(async () => {
  const { browser, page, logs } = await open(url);
  const pos = () => page.evaluate(() => {
    const p = document.querySelector('.ssg-select-editor-popover'); const e = document.querySelector('.ssg-cell-editor');
    const r = (el) => { if (!el) return null; const b = el.getBoundingClientRect(); return [Math.round(b.left), Math.round(b.top), Math.round(b.width), Math.round(b.height)]; };
    return { popover: r(p), editor: r(e) };
  });
  const out = {};
  await (await cellLocator(page, 'r10', 'partCode')).click();
  await page.keyboard.press('F2');
  await page.waitForTimeout(300);
  out.open = await pos();
  await page.mouse.move(1000, 600);
  for (let i = 0; i < 4; i++) { await page.mouse.wheel(0, 150); await page.waitForTimeout(150); }
  await page.waitForTimeout(300);
  out.scrolledOut = { ...(await pos()), st: await editorState(page) };
  console.log(await shot(page, `10-scrollout-${tag}`));
  for (let i = 0; i < 4; i++) { await page.mouse.wheel(0, 600); await page.waitForTimeout(100); }
  await page.waitForTimeout(300);
  out.scrolledFar = { ...(await pos()), st: await editorState(page) };
  console.log(await shot(page, `10-scrollfar-${tag}`));
  // その状態で Enter
  const before = (await rowOf(page, 'r10')).partCode;
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Enter');
  await page.waitForTimeout(300);
  out.enter = { before, after: (await rowOf(page, 'r10')).partCode, st: await editorState(page) };
  console.log(await shot(page, `10-after-enter-${tag}`));
  console.log(JSON.stringify(out, null, 1));
  console.log(logs.filter(l => !l.includes('DevTools')).join('\n'));
  await browser.close();
})();
