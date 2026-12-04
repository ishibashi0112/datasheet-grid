const { launch, sleep } = require('./helpers.cjs');
(async () => {
  const { browser, page, logs } = await launch({ scale: 2 });
  await page.evaluate(() => { window.__app.setPresenceFrozen(true); window.__app.setMotion('off'); });
  await sleep(300);
  const cell = (rk, ck) => page.locator(`.ssg-body-row[data-row-key="${rk}"] [data-ssg-col-key="${ck}"]`).first();
  // 枠の左端のセル(S10-5140 2Q)と、上端のセル(S10-5130 3Q)を直す
  for (const [rk, ck, v] of [['S10-5140', 'q2', '5000'], ['S10-5130', 'q3', '3000'], ['S10-5180', 'q2', '400']]) {
    const b = await cell(rk, ck).boundingBox();
    await page.mouse.click(b.x + b.width / 2, b.y + b.height / 2);
    await page.keyboard.type(v);
    await page.keyboard.press('Enter');
    await sleep(150);
  }
  // 要承認の枠の中のセル(年計は読み取り専用)… 状態を直す: S10-5180 は要承認
  await page.mouse.click(300, 150); // 外を押してアクティブセルを外す…(見出し)
  await page.keyboard.press('Escape');
  await sleep(300);
  await page.screenshot({ path: 'shots/zoom-unsaved-in-frame.png', clip: { x: 590, y: 320, width: 250, height: 240 } });
  console.log(logs.join('\n'));
  await browser.close();
})();
