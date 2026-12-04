// 「選んだ範囲だけ」: 操作の順番ごとに効くか
const L = require('./lib.cjs');
const url = 'http://localhost:5663/?rows=2000';
async function dragRange(page) {
  const a = await page.locator('[data-row-key="2"] [data-ssg-col-key="maker"]').first().boundingBox();
  const b = await page.locator('[data-row-key="10"] [data-ssg-col-key="spec"]').first().boundingBox();
  await page.mouse.move(a.x + 20, a.y + 10); await page.mouse.down();
  await page.mouse.move(b.x + 20, b.y + 10, { steps: 8 }); await page.mouse.up();
}
const sel = (page) => page.evaluate(() => document.querySelector('.ssg-bar--bottom')?.textContent?.match(/範囲 (\S+?)\d+ セル/)?.[1] ?? document.querySelector('.ssg-bar--bottom')?.textContent);
const state = (page) => page.evaluate(() => ({ checked: document.querySelector('.ssg-find-bar input[type=checkbox]')?.checked, count: document.querySelector('.ssg-find-bar-count')?.textContent, msg: document.querySelector('.ssg-find-bar-message')?.textContent, overlay: document.querySelectorAll('.ssg-find-scope-overlay').length, range: document.querySelector('.ssg-bar--bottom')?.textContent?.match(/範囲 \S+/)?.[0] }));
(async () => {
  const { browser, page, logs } = await L.open(url);
  // A: 範囲 → Ctrl+H → チェック → 打つ
  await dragRange(page);
  await page.keyboard.press('Control+h');
  console.log('A after Ctrl+H', await state(page));
  await page.locator('.ssg-find-bar label', { hasText: '選んだ範囲だけ' }).click();
  console.log('A after check', await state(page));
  await page.locator('.ssg-find-bar input[aria-label="検索文字列"]').click();
  await page.keyboard.type('(株)'); await page.waitForTimeout(500);
  console.log('A after type', await state(page));
  await L.shot(page, '13b-A');
  // B: Ctrl+H → 打つ → 表で範囲 → チェック
  await page.goto(url); await page.waitForSelector('.ssg-root'); await page.waitForTimeout(300);
  await page.locator('[data-row-key="1"] [data-ssg-col-key="name"]').first().click();
  await page.keyboard.press('Control+h'); await page.keyboard.type('(株)'); await page.waitForTimeout(500);
  await dragRange(page);
  console.log('B after drag', await state(page));
  await page.locator('.ssg-find-bar label', { hasText: '選んだ範囲だけ' }).click();
  console.log('B after check', await state(page));
  // チェックの後に検索の文字を打ち直す
  await page.locator('.ssg-find-bar input[aria-label="検索文字列"]').fill('');
  await page.keyboard.type('株'); await page.waitForTimeout(500);
  console.log('B after retype', await state(page));
  await L.shot(page, '13b-B');
  // C: 範囲 → 置換ボタン(openFind({replace:true}))で前のクエリのまま開く
  await page.goto(url); await page.waitForSelector('.ssg-root'); await page.waitForTimeout(300);
  await page.locator('[data-row-key="1"] [data-ssg-col-key="name"]').first().click();
  await page.keyboard.press('Control+h'); await page.keyboard.type('(株)'); await page.waitForTimeout(300);
  await page.keyboard.press('Escape');
  await dragRange(page);
  await page.keyboard.press('Control+h'); await page.waitForTimeout(400);
  console.log('C reopen with previous query', await state(page));
  await browser.close();
})();
