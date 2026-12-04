// showOriginal / changedOnly を付けたまま少しずつ・大きくスクロール(行の使い回し)
const fs = require('fs');
const { open } = require('./lib.cjs');
(async () => {
  const mode = process.argv[2] || 'signal';
  for (const opt of ['前の値', '変更だけ']) {
    const { browser, page, logs } = await open(`http://localhost:5675/?presence=off&rows=${mode}`);
    await page.evaluate(fs.readFileSync(__dirname + '/check.js', 'utf8'));
    await page.locator('label', { hasText: opt }).locator('input').check();
    if (opt === '前の値') await page.evaluate(() => { window.__expectOrig = true; });
    await page.waitForTimeout(400);
    let total = 0, checks = 0;
    const run = async (l) => { await page.waitForTimeout(150); const r = await page.evaluate(() => window.__check(window.__app.decorations())); checks++; total += r.issues.length; if (r.issues.length) console.log(opt, l, r.issues.slice(0, 4)); };
    const box = await page.locator('.ssg-scroll-container').boundingBox();
    await page.mouse.move(box.x + 400, box.y + 300);
    for (let i = 0; i < 40; i++) { await page.mouse.wheel(0, 110); await run('w' + i); }
    for (const t of [20000, 5000, 60000, 9000, 0, 100000, 1500]) { await page.evaluate((t) => { document.querySelector('.ssg-scroll-container').scrollTop = t; }, t); await run('j' + t); }
    for (let i = 0; i < 15; i++) { await page.click('[data-test=next]'); await run('n' + i); }
    console.log(mode, opt, 'checks', checks, 'issues', total);
    await browser.close();
  }
})();
