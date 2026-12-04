const fs = require('fs');
const { open, shot } = require('./lib.cjs');
(async () => {
  const mode = process.argv[2] || 'signal';
  const { browser, page, logs } = await open(`http://localhost:5675/?presence=off&rows=${mode}`);
  const memo = (k) => page.evaluate((k) => window.__app.rawRows().find((r) => r.id === k).memo, k);
  const tryType = async (label, key, text) => {
    await page.locator(`.ssg-body-row[data-row-key="${key}"] [data-ssg-col-key="memo"]`).click();
    await page.keyboard.type(text);
    await page.keyboard.press('Enter');
    await page.waitForTimeout(300);
    console.log(label, key, JSON.stringify(await memo(key)));
  };
  await tryType('fresh JP', 'S-00002', '公開後');
  await tryType('fresh ascii', 'S-00003', 'abc');
  await tryType('fresh JP again', 'S-00004', 'テスト');
  await page.click('[data-test=publish]'); await page.waitForTimeout(1200);
  await tryType('after publish ascii', 'S-00005', 'xyz');
  await tryType('after publish JP', 'S-00006', '日本');
  await tryType('after publish ascii 2', 'S-00007', 'qq');
  await browser.close();
})();
