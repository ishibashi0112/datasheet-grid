const { launch, BASE, shot, cellOf, rowOf, changeCount, popoverInfo } = require('./lib.cjs');
const log = (...a) => console.log(...a);
const activeCell = (page) => page.evaluate(() => {
  const a = document.querySelector('.ssg-body-cell[aria-selected="true"]');
  return a ? a.closest('[data-row-key]').dataset.rowKey + ':' + a.dataset.ssgColKey : null;
});
(async () => {
  const { browser, page, logs } = await launch();
  await page.goto(BASE + '/employees');
  await page.waitForSelector('.ssg-body-cell', { timeout: 60000 });
  await page.waitForTimeout(800);
  // PageDown / End etc
  await cellOf(page, 'E00005', 'department').dblclick();
  await page.waitForTimeout(150);
  let pi = await popoverInfo(page);
  log('open', pi.inputValue, 'activedesc', pi.activedesc, 'hl', JSON.stringify(pi.options.filter((o) => o.hl)));
  await page.keyboard.press('PageDown');
  await page.waitForTimeout(80);
  pi = await popoverInfo(page);
  log('PageDown hl', JSON.stringify(pi.options.filter((o) => o.hl)), 'activedesc', pi.activedesc);
  for (let i = 0; i < 6; i += 1) await page.keyboard.press('PageDown');
  await page.waitForTimeout(80);
  pi = await popoverInfo(page);
  log('PageDown x7 hl', JSON.stringify(pi.options.filter((o) => o.hl)), 'activedesc', pi.activedesc, 'activedesc exists', await page.evaluate((id) => !!document.getElementById(id), pi.activedesc));
  await page.keyboard.press('PageUp');
  await page.waitForTimeout(80);
  pi = await popoverInfo(page);
  log('PageUp hl', JSON.stringify(pi.options.filter((o) => o.hl)));
  // ArrowUp at top? go to top
  for (let i = 0; i < 10; i += 1) await page.keyboard.press('PageUp');
  await page.keyboard.press('ArrowUp');
  await page.waitForTimeout(80);
  pi = await popoverInfo(page);
  log('ArrowUp at top hl', JSON.stringify(pi.options.filter((o) => o.hl)));
  // End/Home move caret
  await page.keyboard.press('End');
  const caret = await page.evaluate(() => { const i = document.querySelector('.ssg-cell-editor input'); return [i.selectionStart, i.selectionEnd, i.value.length]; });
  log('End caret', JSON.stringify(caret));
  // hover an option with the mouse
  const opt = page.locator('.ssg-select-editor-popover [role=option]').nth(3);
  const box = await opt.boundingBox();
  await page.mouse.move(box.x + 30, box.y + 10);
  await page.waitForTimeout(100);
  pi = await popoverInfo(page);
  log('hover hl', JSON.stringify(pi.options.filter((o) => o.hl)));
  // wheel inside list
  await page.mouse.wheel(0, 200);
  await page.waitForTimeout(200);
  pi = await popoverInfo(page);
  log('after wheel in list open', pi.open, 'first visible', pi.options[0]?.text);
  await page.screenshot({ path: shot('13-wheel-list.png'), clip: { x: 400, y: 150, width: 500, height: 450 } });
  // click option
  const target = page.locator('.ssg-select-editor-popover [role=option]').nth(2);
  const ttext = await target.textContent();
  const c0 = await changeCount(page);
  await target.click();
  await page.waitForTimeout(200);
  log('clicked', ttext, '->', (await rowOf(page, 'E00005'))?.department, 'changes+', (await changeCount(page)) - c0, 'active', await activeCell(page), 'open', (await popoverInfo(page)).open);
  // grid scroll while open
  await cellOf(page, 'E00008', 'department').dblclick();
  await page.waitForTimeout(150);
  const r1 = (await popoverInfo(page)).rect;
  const grid = page.locator('.ssg-root').first();
  const gb = await page.locator('.ssg-body-row[data-row-key="E00012"] [data-ssg-col-key="kana"]').first().boundingBox();
  await page.mouse.move(gb.x + 20, gb.y + 10);
  await page.mouse.wheel(0, 120);
  await page.waitForTimeout(300);
  const after = await popoverInfo(page);
  const inputRect = await page.evaluate(() => document.querySelector('.ssg-cell-editor')?.getBoundingClientRect().toJSON());
  log('grid wheel while open: before', JSON.stringify(r1), 'after open', after.open, JSON.stringify(after.rect), 'editor', JSON.stringify(inputRect));
  await page.screenshot({ path: shot('13-grid-scroll-open.png') });
  await page.keyboard.press('Escape');
  // window resize while open
  await cellOf(page, 'E00010', 'department').dblclick();
  await page.waitForTimeout(150);
  await page.setViewportSize({ width: 900, height: 700 });
  await page.waitForTimeout(300);
  const rs = await popoverInfo(page);
  const er = await page.evaluate(() => document.querySelector('.ssg-cell-editor')?.getBoundingClientRect().toJSON());
  log('resize while open: open', rs.open, 'pop', JSON.stringify(rs.rect), 'editor', JSON.stringify(er));
  await page.screenshot({ path: shot('13-resize-open.png') });
  await page.keyboard.press('Escape');
  await page.setViewportSize({ width: 1400, height: 900 });
  // bottom of viewport: open near bottom
  await page.waitForTimeout(300);
  const lastVisible = await page.evaluate(() => {
    const rows = [...document.querySelectorAll('.ssg-body-row[data-pane="center"], .ssg-body-row')];
    const vis = rows.filter((r) => { const b = r.getBoundingClientRect(); return b.bottom < innerHeight - 5 && b.top > 200; });
    return vis.at(-1)?.dataset.rowKey;
  });
  await cellOf(page, lastVisible, 'department').dblclick();
  await page.waitForTimeout(200);
  const bt = await popoverInfo(page);
  const cr = await cellOf(page, lastVisible, 'department').boundingBox();
  log('bottom row', lastVisible, 'cell', JSON.stringify(cr), 'pop', JSON.stringify(bt.rect));
  await page.screenshot({ path: shot('13-bottom.png') });
  await page.keyboard.press('Escape');
  await browser.close();
  logs.filter((l) => !/DevTools|HMR|Fast Refresh/.test(l.text)).forEach((l) => log('LOG', l.type, l.text.slice(0, 300)));
})();
