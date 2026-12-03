// axe-core で置換の段を開いた状態も検査
const { open, shot } = require('./lib.cjs');
const fs = require('fs');
const path = require('path');
const axeSrc = fs.readFileSync(path.resolve(__dirname, '../node_modules/axe-core/axe.min.js'), 'utf8');
async function runAxe(page, label, context) {
  await page.addScriptTag({ content: axeSrc }).catch(() => {});
  const res = await page.evaluate(async (ctx) => {
    const r = await window.axe.run(ctx ? document.querySelector(ctx) : document, { resultTypes: ['violations'] });
    return r.violations.map((v) => ({ id: v.id, impact: v.impact, help: v.help, nodes: v.nodes.slice(0, 4).map((n) => n.target.join(' ') + ' :: ' + (n.failureSummary || '').replace(/\s+/g, ' ').slice(0, 200)), count: v.nodes.length }));
  }, context);
  console.log(`== ${label}: ${res.length} 件`);
  for (const v of res) console.log(`  [${v.impact}] ${v.id} (${v.count}) ${v.help}\n    ` + v.nodes.join('\n    '));
}
(async () => {
  const { browser, page, logs } = await open({ query: '/?fail=0' });
  await runAxe(page, '初期');
  await page.locator('.ssg-body-cell').nth(3).click();
  await page.keyboard.press('Control+h');
  await page.keyboard.type('問合せ');
  await page.waitForTimeout(400);
  await runAxe(page, '置換の段を開いて検索');
  // 置換後を打って置換
  await page.keyboard.press('Tab'); await page.keyboard.press('Tab'); await page.keyboard.press('Tab'); await page.keyboard.press('Tab');
  await page.keyboard.type('問い合わせ');
  await page.keyboard.press('Enter');
  await page.waitForTimeout(300);
  await runAxe(page, '置換の後(知らせあり)');
  // 範囲だけ
  await page.keyboard.press('Escape');
  await page.locator('.ssg-body-cell').nth(3).click();
  await page.keyboard.press('Shift+ArrowDown'); await page.keyboard.press('Shift+ArrowDown');
  await page.keyboard.press('Control+h');
  await page.locator('.ssg-find-bar input[type=checkbox]').first().check();
  await page.waitForTimeout(200);
  await runAxe(page, '選んだ範囲だけ');
  await page.keyboard.press('Escape');
  // ダイアログ
  await page.getByRole('button', { name: 'ダイアログで開く' }).click();
  await page.waitForTimeout(400);
  await page.locator('dialog .ssg-body-cell').nth(3).click();
  await page.keyboard.press('Control+h');
  await page.keyboard.type('サーバ');
  await page.waitForTimeout(400);
  await runAxe(page, 'ダイアログで置換の段');
  console.log(logs.filter((l) => !/vite|DevTools/.test(l)).join('\n'));
  await browser.close();
})();
