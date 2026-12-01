const { open, shot, cellLocator, rowOf, editorState } = require('./lib.cjs');
const url = process.argv[2] ?? 'http://localhost:5616/';
(async () => {
  const { browser, page, logs } = await open(url);
  const pos = () => page.evaluate(() => {
    const p = document.querySelector('.ssg-select-editor-popover'); const e = document.querySelector('.ssg-cell-editor');
    const a = document.querySelector('.ssg-cell-editor-input');
    const r = (el) => { if (!el) return null; const b = el.getBoundingClientRect(); return [Math.round(b.left), Math.round(b.top), Math.round(b.width), Math.round(b.height)]; };
    return { popover: r(p), editor: r(e), input: r(a), focus: document.activeElement?.className };
  });
  const out = {};
  async function openPart(id, q = 'm8') {
    await (await cellLocator(page, id, 'partCode')).click();
    await page.keyboard.type(q);
    await page.waitForTimeout(250);
  }
  await openPart('r10');
  out.open = await pos();
  await page.mouse.move(1000, 600);
  await page.mouse.wheel(0, 300);
  await page.waitForTimeout(400);
  out.afterVScroll = { ...(await pos()), st: await editorState(page) };
  console.log(await shot(page, '09-vscroll'));
  await page.keyboard.press('Escape');
  await page.waitForTimeout(200);
  // 上へ戻す
  await page.mouse.wheel(0, -2000);
  await page.waitForTimeout(300);
  await openPart('r10');
  await page.mouse.move(1000, 600);
  await page.mouse.wheel(300, 0);
  await page.waitForTimeout(400);
  out.afterHScroll = { ...(await pos()), st: await editorState(page) };
  console.log(await shot(page, '09-hscroll'));
  await page.keyboard.press('Escape');
  await page.mouse.wheel(-2000, 0);
  await page.waitForTimeout(300);
  // 一覧の中でホイール
  await openPart('r10');
  const pb = out.open.popover;
  await page.mouse.move(pb[0] + 50, pb[1] + 60);
  await page.mouse.wheel(0, 200);
  await page.waitForTimeout(300);
  out.wheelInList = { ...(await pos()), st: await editorState(page), scrollTop: await page.evaluate(() => document.querySelector('.ssg-select-editor-scroller')?.scrollTop), tableScroll: await page.evaluate(() => [...document.querySelectorAll('.ssg-root *')].filter(e => e.scrollTop > 0).map(e => e.className + ':' + e.scrollTop).slice(0, 3)) };
  console.log(await shot(page, '09-wheel-in-list'));
  // ウィンドウの大きさを変える
  await page.setViewportSize({ width: 900, height: 600 });
  await page.waitForTimeout(500);
  out.afterResize = { ...(await pos()), st: await editorState(page) };
  console.log(await shot(page, '09-resize'));
  await page.keyboard.press('Escape');
  await page.setViewportSize({ width: 1400, height: 860 });
  await page.waitForTimeout(300);
  // 単位を開いたまま、部品のグループを閉じる(単位の列が隠れる)
  await (await cellLocator(page, 'r12', 'unit')).click();
  await page.keyboard.type('pcs');
  await page.waitForTimeout(200);
  const before = (await rowOf(page, 'r12')).unit;
  await page.evaluate(() => window.__grid.setColumnGroupOpen('part', false));
  await page.waitForTimeout(400);
  out.closeGroupWhileUnitOpen = { ...(await pos()), st: await editorState(page), before, after: (await rowOf(page, 'r12')).unit };
  console.log(await shot(page, '09-close-group'));
  await page.keyboard.press('Enter');
  await page.waitForTimeout(300);
  out.closeGroupThenEnter = { st: await editorState(page), after: (await rowOf(page, 'r12')).unit, active: await page.evaluate(() => document.querySelector('.ssg-active-cell, [data-ssg-active-cell]')?.className) };
  console.log(await shot(page, '09-close-group-enter'));
  await page.evaluate(() => window.__grid.setColumnGroupOpen('part', true));
  await page.waitForTimeout(300);
  // 部品を開いたまま、調達のグループを閉じる(部品の列は残る。列の位置が変わらない)、さらに部品のグループのボタンを押す
  await openPart('r14');
  await page.evaluate(() => window.__grid.setColumnGroupOpen('procure', false));
  await page.waitForTimeout(400);
  out.closeOtherGroup = { ...(await pos()), st: await editorState(page) };
  // 開閉のボタンをマウスで(部品のグループ)
  const btn = page.locator('.ssg-col-group-cell button').first();
  await btn.click();
  await page.waitForTimeout(400);
  out.clickGroupToggle = { ...(await pos()), st: await editorState(page), r14: (await rowOf(page, 'r14')).partCode };
  console.log(await shot(page, '09-group-toggle-click'));
  console.log(JSON.stringify(out, null, 1));
  console.log(logs.filter(l => !l.includes('DevTools')).join('\n'));
  await browser.close();
})();
