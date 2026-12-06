// 結合なし(?nospan=1)で、候補と 1.15.0 の本番ビルドを同じ操作で比べる
const path = require('path');
const fs = require('fs');
const { open, state, shot, clickCell, logSince, SHOTS } = require('./lib.cjs');
async function run(label, opts) {
  const { browser, page, logs } = await open({ ...opts, query: '?nospan=1' });
  const snaps = [];
  const snap = async (name) => {
    await page.waitForTimeout(name === "load" ? 1500 : 600);
    const html = await page.evaluate(() => document.querySelector('.ssg-root').outerHTML.replace(/ssg-[a-z0-9]{5,}-\d+/g, 'ID'));
    const st = await state(page);
    const gs = await page.evaluate(() => JSON.stringify(window.__grid.getState()));
    const buf = await page.screenshot();
    fs.writeFileSync(path.join(SHOTS, `reg-${label}-${name}.png`), buf);
    snaps.push({ name, html, st: JSON.stringify(st), gs, buf });
  };
  await snap('load');
  await clickCell(page, 5, 'name'); await clickCell(page, 9, 'team', ['Shift']); await page.mouse.move(5, 5); await snap('range');
  await page.keyboard.press('Shift+ArrowDown'); await page.keyboard.press('Shift+ArrowLeft'); await snap('shift-keys');
  await clickCell(page, 3, 'memo'); await page.keyboard.type('abc'); await page.keyboard.press('Enter'); await page.waitForTimeout(300); await page.mouse.move(5, 5); await snap('edit');
  await clickCell(page, 6, 'role'); await page.keyboard.press('Delete'); await page.waitForTimeout(300); await snap('delete');
  await page.evaluate(() => navigator.clipboard.writeText('x\ty\nz\tw')); await clickCell(page, 8, 'name'); await page.keyboard.press('Control+v'); await page.waitForTimeout(300); await page.mouse.move(5, 5); await snap('paste');
  await clickCell(page, 7, 'active'); await page.keyboard.press('Space'); await page.waitForTimeout(300); await snap('checkbox');
  await page.keyboard.press('Control+z'); await page.waitForTimeout(300); await snap('undo');
  await clickCell(page, 10, 'dept'); await page.keyboard.press('Control+ArrowDown'); await page.waitForTimeout(400); await snap('ctrl-down');
  await page.keyboard.press('Control+Home'); await page.keyboard.press('PageDown'); await page.keyboard.press('PageDown'); await page.waitForTimeout(400); await snap('pagedown');
  await page.keyboard.press('Control+f'); await page.keyboard.type('研修中'); await page.waitForTimeout(800); await snap('find');
  await page.keyboard.press('Escape');
  const log = await logSince(page, 0);
  await browser.close();
  return { snaps, log: JSON.stringify(log), logs: logs.filter((l) => !l.includes('[vite]') && !l.includes('DevTools')) };
}
(async () => {
  const a = await run('cand', {});
  const b = await run('v115', { dist: path.resolve(__dirname, '../../app115/dist') });
  for (let i = 0; i < a.snaps.length; i++) {
    const x = a.snaps[i], y = b.snaps[i];
    const htmlSame = x.html === y.html;
    let firstDiff = -1; if (!htmlSame) { for (let j = 0; j < Math.max(x.html.length, y.html.length); j++) if (x.html[j] !== y.html[j]) { firstDiff = j; break; } }
    console.log(x.name, 'html', htmlSame ? 'same' : `DIFF at ${firstDiff}: cand=${JSON.stringify(x.html.slice(firstDiff - 80, firstDiff + 120))}\n   v115=${JSON.stringify(y.html.slice(firstDiff - 80, firstDiff + 120))}`, 'state', x.st === y.st ? 'same' : `DIFF ${x.st} vs ${y.st}`, 'getState', x.gs === y.gs ? 'same' : 'DIFF', 'png', x.buf.equals(y.buf) ? 'same' : 'DIFF');
  }
  console.log('rowsChange log', a.log === b.log ? 'same' : `DIFF\n${a.log}\n${b.log}`);
  console.log('console cand', a.logs, 'v115', b.logs);
})();
