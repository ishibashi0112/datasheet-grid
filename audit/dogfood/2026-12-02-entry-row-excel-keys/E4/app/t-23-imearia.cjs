const { open } = require('./t-common.cjs');
(async () => {
  const { browser, page } = await open();
  await page.locator('.ssg-body-row[aria-rowindex="3"] .ssg-body-cell').nth(2).click();
  console.log(await page.evaluate(() => {
    const i = document.activeElement;
    const attrs = [...i.attributes].map((a) => a.name + '=' + a.value).join(' ');
    const live = [...document.querySelectorAll('[aria-live]')].map((e) => e.className + ' live=' + e.getAttribute('aria-live') + ' text=' + e.textContent.slice(0, 80));
    return { attrs, parentRole: i.closest('[role]')?.getAttribute('role'), parentAD: i.closest('[aria-activedescendant]')?.getAttribute('aria-activedescendant'), live };
  }));
  // アクセシビリティツリー
  const cdp = await page.context().newCDPSession(page);
  const { nodes } = await cdp.send('Accessibility.getFullAXTree');
  const focused = nodes.filter((n) => n.properties?.some((p) => p.name === 'focused' && p.value.value));
  console.log('focused AX', JSON.stringify(focused.map((n) => ({ role: n.role?.value, name: n.name?.value, desc: n.description?.value })), null, 0));
  // 入力行へ
  await page.keyboard.press('Control+End'); await page.keyboard.press('ArrowDown');
  const r2 = await cdp.send('Accessibility.getFullAXTree');
  const f2 = r2.nodes.filter((n) => n.properties?.some((p) => p.name === 'focused' && p.value.value));
  console.log('focused AX on new row', JSON.stringify(f2.map((n) => ({ role: n.role?.value, name: n.name?.value, desc: n.description?.value }))));
  const live2 = await page.evaluate(() => [...document.querySelectorAll('[aria-live]')].map((e) => e.className + ' text=' + e.textContent.slice(0, 80)));
  console.log('live on new row', JSON.stringify(live2));
  await browser.close();
})();
