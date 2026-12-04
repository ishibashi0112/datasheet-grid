const { launch, sleep } = require('./helpers.cjs');
(async () => {
  const { browser, page, logs } = await launch({ scale: 3 });
  await page.evaluate(() => { window.__app.setPresenceFrozen(true); window.__app.setMotion('off'); window.__app.setPresenceOn(false); });
  await page.evaluate(() => { const s = document.querySelector('.ssg-scroll-container'); s.scrollTop = s.scrollHeight; });
  await sleep(500);
  const c = page.locator('.ssg-body-row[data-row-key="L95-5690"] [data-ssg-col-key="q2"]').first();
  const b = await c.boundingBox();
  await page.mouse.click(b.x + 30, b.y + 10);
  await page.keyboard.down('Shift'); await page.keyboard.press('ArrowRight'); await page.keyboard.up('Shift');
  await sleep(400);
  await page.screenshot({ path: 'shots/bottom-04-active-lastrow.png', clip: { x: 480, y: 735, width: 360, height: 100 } });
  await browser.close();
})();
