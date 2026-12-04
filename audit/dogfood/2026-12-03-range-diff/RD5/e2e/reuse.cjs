// 行の要素の使い回し: 削除の行の目印・説明・追加の色が別の行に残らないか
const fs = require('fs');
const { open, shot } = require('./lib.cjs');
(async () => {
  const mode = process.argv[2] || 'signal';
  const { browser, page, logs } = await open(`http://localhost:5675/?presence=off&rows=${mode}`);
  await page.evaluate(fs.readFileSync(__dirname + '/check.js', 'utf8'));
  let total = 0;
  const run = async (l) => { await page.waitForTimeout(200); const r = await page.evaluate(() => window.__check(window.__app.decorations())); total += r.issues.length; if (r.issues.length) console.log(l, r.issues.slice(0, 5)); };
  const box = await page.locator('.ssg-scroll-container').boundingBox();
  await page.mouse.move(box.x + 400, box.y + 300);
  for (let k = 0; k < 6; k++) {
    // ▼ で削除の行まで
    for (let i = 0; i < 40; i++) { await page.click('[data-test=next]'); await page.waitForTimeout(60); const t = await page.evaluate(() => document.querySelector('.ssg-body-row--change-target')?.getAttribute('data-row-key')); if (t) { await page.evaluate((t) => { window.__lastTarget = t; }, t); break; } }
    await run(`at target ${k}`);
    // 少しずつ下へ・上へ
    await page.mouse.move(box.x + 400, box.y + 300);
    for (let i = 0; i < 8; i++) { await page.mouse.wheel(0, 90); await run(`down ${k}-${i}`); }
    for (let i = 0; i < 16; i++) { await page.mouse.wheel(0, -90); await run(`up ${k}-${i}`); }
    for (let i = 0; i < 8; i++) { await page.mouse.wheel(0, 90); await run(`down2 ${k}-${i}`); }
  }
  // アクティブセルを動かすと目印が外れる
  await page.locator('.ssg-body-cell[data-ssg-col-key="staff"]').nth(3).click();
  await page.evaluate(() => { window.__lastTarget = '__none__'; });
  await run('after click (target should be gone)');
  console.log('TOTAL', total);
  console.log(logs.filter((l) => !l.includes('[vite]') && !/agent repair|what it means|deeper evidence|HUGE_FAN_IN|in <App>|at http/.test(l)).join('\n').slice(0, 2000));
  await browser.close();
})();
