// 1 回の編集で条件付き書式の集計(vD)と合計行の集計(HD)が何回走るか(本番ビルドの minify 後の位置に条件付きブレークポイント)
const L = require('./lib.cjs');
const { launch, cell, installProbe, waitRowsCommit, rowsCount } = L;
const track = process.argv[2], vdCol = +process.argv[3], hdCol = +process.argv[4], extra = process.argv[5] ?? '';
(async () => {
  const { browser, page } = await launch(`http://localhost:5626/?track=${track}${extra}`);
  await installProbe(page);
  await page.waitForTimeout(1000);
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Debugger.enable');
  const urlRegex = 'index-.*\\.js';
  await cdp.send('Debugger.setBreakpointByUrl', { urlRegex, lineNumber: 19, columnNumber: vdCol, condition: '(window.__vd=(window.__vd||0)+1, (window.__vdStack=window.__vdStack||[]).push(new Error().stack.split("\\n").slice(2,9).join("|")), false)' });
  await cdp.send('Debugger.setBreakpointByUrl', { urlRegex, lineNumber: 19, columnNumber: hdCol, condition: '(window.__hd=(window.__hd||0)+1, false)' });
  await page.evaluate(() => { window.__vd = 0; window.__hd = 0; window.__vdStack = []; });
  await cell(page, 1000003, 'qty').click();
  await page.keyboard.type('77');
  const c = await rowsCount(page);
  await page.keyboard.press('Enter');
  await waitRowsCommit(page, c);
  await page.waitForTimeout(500);
  console.log(JSON.stringify(await page.evaluate(() => ({ vd: window.__vd, hd: window.__hd, stacks: window.__vdStack }))));
  await browser.close();
})();
