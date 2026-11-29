const { open } = require('./lib.cjs');
(async () => {
  const { browser, page } = await open();
  const owner = page.locator('.ssg-header-row [role="columnheader"]', { hasText: 'Owner' });
  const ob = await owner.boundingBox();
  await page.mouse.move(ob.x + ob.width / 2, ob.y + ob.height / 2); await page.waitForTimeout(150);
  await owner.locator('button').last().click(); await page.waitForTimeout(300);
  await page.locator('.ssg-menu-panel').getByText('Choose columns').click(); await page.waitForTimeout(500);
  const html = await page.evaluate(() => {
    const p = document.querySelector('[role="dialog"]');
    const clean = (el, d) => {
      let s = `${'  '.repeat(d)}<${el.tagName.toLowerCase()}${[...el.attributes].filter(a => !['style'].includes(a.name)).map(a => ` ${a.name}="${a.value.slice(0, 60)}"`).join('')}>`;
      const txt = [...el.childNodes].filter(n => n.nodeType === 3).map(n => n.nodeValue.trim()).join('');
      if (txt) s += ` "${txt}"`;
      s += '\n';
      if (el.tagName !== 'svg') for (const c of el.children) s += clean(c, d + 1);
      return s;
    };
    return clean(p, 0);
  });
  console.log(html.split('\n').slice(0, 140).join('\n'));
  await browser.close();
})();
