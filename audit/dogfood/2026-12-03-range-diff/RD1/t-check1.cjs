const { launch, checkDecorations, checkLabels } = require('./helpers.cjs');
(async () => {
  const { browser, page, logs } = await launch();
  await page.evaluate(() => { window.__app.setPresenceFrozen(true); window.__app.setMotion('off'); });
  await page.waitForTimeout(400);
  console.log(JSON.stringify(await checkDecorations(page), null, 1));
  console.log(JSON.stringify(await checkLabels(page), null, 1));
  console.log(logs.join('\n'));
  await browser.close();
})();
