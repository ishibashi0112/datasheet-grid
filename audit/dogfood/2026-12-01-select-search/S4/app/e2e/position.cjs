const { open, shot, cellBox, cellText, clickCell, visibleOption } = require('./lib.cjs');
(async () => {
  const configs = [
    { name: 'dsf1', opts: { viewport: { width: 1280, height: 700 } } },
    { name: 'dsf1.25', opts: { viewport: { width: 1280, height: 700 }, dsf: 1.25 } },
    { name: 'dsf1.5', opts: { viewport: { width: 1280, height: 700 }, dsf: 1.5 } },
    { name: 'scale0.8', opts: { viewport: { width: 1280, height: 700 }, query: '/?scale=0.8' } },
  ];
  for (const c of configs) {
    const { browser, page, logs } = await open(c.opts);
    for (const [where, key] of [['上', 'IN-00002'], ['下', 'IN-00011']]) {
      const cb = await cellBox(page, key, 'equipmentId');
      await clickCell(page, key, 'equipmentId', { dbl: true });
      await page.waitForTimeout(400);
      const p = await page.evaluate(() => { const r = document.querySelector('.ssg-select-editor-popover')?.getBoundingClientRect(); const i = document.activeElement.getBoundingClientRect(); return r && { l: +r.left.toFixed(1), t: +r.top.toFixed(1), b: +r.bottom.toFixed(1), w: +r.width.toFixed(1), inputL: +i.left.toFixed(1), inputT: +i.top.toFixed(1), inputB: +i.bottom.toFixed(1), inputW: +i.width.toFixed(1), vh: innerHeight }; });
      const vo = await visibleOption(page, 1);
      const hit = await page.evaluate(([x, y]) => document.elementFromPoint(x, y)?.closest('[role=option]')?.id ?? document.elementFromPoint(x, y)?.className, [vo.x, vo.y]);
      await shot(page, `12-${c.name}-${where}`);
      await page.mouse.click(vo.x, vo.y);
      await page.waitForTimeout(300);
      const after = await cellText(page, key, 'equipmentId');
      console.log(c.name, where, '| cell', { x: +cb.x.toFixed(1), y: +cb.y.toFixed(1), w: cb.width, h: +cb.height.toFixed(1) }, '| pop', p, '| hit', hit === vo.id ? 'ok' : hit, '| chose', vo.text, '→', after, after === vo.text ? 'OK' : 'NG');
    }
    const errs = logs.filter(l => !l.includes('vite') && !l.includes('DevTools'));
    if (errs.length) console.log(errs.join('\n'));
    await browser.close();
  }
})();
