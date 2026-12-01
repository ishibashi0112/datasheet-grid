const { open, shot, cellBox, cellText, clickCell } = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await open();
  await clickCell(page, 'IN-00003', 'equipmentId', { dbl: true });
  await page.waitForTimeout(500);
  const opt = page.locator('[role=option]').nth(2);
  const ob = await opt.boundingBox();
  const x = ob.x + ob.width / 2, y = ob.y + ob.height / 2;
  const hit = await page.evaluate(([x, y]) => { const e = document.elementFromPoint(x, y); return e?.outerHTML.slice(0, 200) + ' | closest option: ' + (e?.closest('[role=option]')?.textContent ?? 'none'); }, [x, y]);
  console.log('box', ob, '\nhit', hit, '\nopt', await opt.textContent());
  const pop = await page.evaluate(() => { const p = document.querySelector('.ssg-select-editor-popover'); return { rect: p.getBoundingClientRect().toJSON(), style: p.getAttribute('style'), anim: getComputedStyle(p).animationName, transform: getComputedStyle(p).transform }; });
  console.log('pop', pop);
  await shot(page, '11-click-opt');
  await page.mouse.click(x, y);
  await page.waitForTimeout(300);
  console.log('after click', await cellText(page, 'IN-00003', 'equipmentId'));
  await browser.close();
})();
