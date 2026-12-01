const { open, cellLocator } = require('./lib.cjs');
const url = process.argv[2];
async function timeKey(page, key, cond) {
  await page.evaluate((cond) => {
    window.__done = null; window.__t0 = null;
    const onKey = () => { window.__t0 = performance.now(); window.removeEventListener('keydown', onKey, true); };
    window.addEventListener('keydown', onKey, true);
    const check = new Function('return (' + cond + ')');
    const tick = () => { if (window.__t0 != null && check()) { requestAnimationFrame(() => requestAnimationFrame(() => { window.__done = performance.now() - window.__t0; })); return; } setTimeout(tick, 1); };
    tick();
  }, cond);
  await page.keyboard.press(key);
  await page.waitForFunction(() => window.__done != null, null, { timeout: 30000 });
  return Math.round(await page.evaluate(() => window.__done));
}
const OPEN = "document.querySelector('[role=listbox] [role=option]')";
const CLOSED = "!document.querySelector('.ssg-select-editor-popover')";
(async () => {
  const { browser, page } = await open(url);
  const out = [];
  for (let i = 0; i < 4; i++) {
    await (await cellLocator(page, 'r' + (3 + i), 'partCode')).click();
    await page.waitForTimeout(200);
    const a = await timeKey(page, 'F2', OPEN);
    await timeKey(page, 'Escape', CLOSED);
    await page.waitForTimeout(200);
    const b = await timeKey(page, 'F2', OPEN);
    await timeKey(page, 'Escape', CLOSED);
    // 数量を書き換えて再レンダー
    await (await cellLocator(page, 'r' + (3 + i), 'qty')).click();
    await page.keyboard.type('5');
    const c = await timeKey(page, 'Enter', CLOSED);
    await page.waitForTimeout(200);
    await (await cellLocator(page, 'r' + (3 + i), 'partCode')).click();
    await page.waitForTimeout(200);
    const d = await timeKey(page, 'F2', OPEN);
    await timeKey(page, 'Escape', CLOSED);
    out.push({ open1: a, open2: b, qtyCommit: c, openAfterEdit: d });
  }
  console.log(url, JSON.stringify(out));
  await browser.close();
})();
