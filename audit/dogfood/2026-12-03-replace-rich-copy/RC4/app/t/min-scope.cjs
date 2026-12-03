// 最小: 範囲を選ぶ → Ctrl+H → 打つ → 「選んだ範囲だけ」 で範囲が消えている
const { chromium } = require('playwright');
(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage();
  await page.goto('http://localhost:5664/?min=1&ime=0');
  await page.waitForSelector('.ssg-body-cell');
  await page.locator('.ssg-body-cell').first().click();
  await page.keyboard.press('Shift+ArrowDown');
  const range = () => page.evaluate(() => [...document.querySelectorAll('[role=gridcell][aria-selected=true]')].length);
  console.log('選んだセル', await range());
  await page.keyboard.press('Control+h');
  console.log('Ctrl+H の後 選んだセル', await range());
  await page.keyboard.type('社名');
  await page.waitForTimeout(300);
  console.log('打った後 選んだセル', await range(), await page.evaluate(() => document.querySelector('.ssg-find-bar-count').textContent));
  await page.locator('.ssg-find-bar input[type=checkbox]').focus();
  await page.keyboard.press('Space');
  await page.waitForTimeout(200);
  console.log('チェック:', await page.evaluate(() => ({ checked: document.querySelector('.ssg-find-bar input[type=checkbox]').checked, msg: document.querySelector('.ssg-find-bar-message').textContent })));
  await browser.close();
})();
