const { open } = require('./t-common.cjs');
(async () => {
  const { browser, page } = await open();
  await page.locator('.ssg-shell').focus();
  await page.keyboard.press('ArrowDown'); await page.keyboard.press('Control+End'); await page.keyboard.press('ArrowDown');
  await page.waitForTimeout(200);
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('DOM.enable'); await cdp.send('CSS.enable');
  const { root } = await cdp.send('DOM.getDocument');
  const { nodeId } = await cdp.send('DOM.querySelector', { nodeId: root.nodeId, selector: '.ssg-row-header-cell--new' });
  const m = await cdp.send('CSS.getMatchedStylesForNode', { nodeId });
  for (const r of m.matchedCSSRules) {
    const color = r.rule.style.cssProperties.filter((p) => p.name === 'color' && p.value);
    if (color.length) console.log(r.rule.selectorList.text, '=>', color.map((c) => c.value).join(','));
  }
  console.log('class', await page.evaluate(() => document.querySelector('.ssg-row-header-cell--new').className));
  await browser.close();
})();
