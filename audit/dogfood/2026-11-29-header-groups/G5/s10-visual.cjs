// 表示倍率・縮小した箱・ハイコントラスト・動きを減らす での見出しの段
const { open, shot, box } = require('./lib.cjs');
const resetOnce = () => {
  if (!sessionStorage.getItem('x')) {
    localStorage.removeItem('g5-schedule-state');
    sessionStorage.setItem('x', '1');
  }
};
const lines = (page) =>
  page.evaluate(() => {
    // 各ペインの見出しの段の下端(y)と、ペインの境目の x を比べる
    const out = [];
    for (const pane of ['left', 'center', 'right']) {
      const rows = [...document.querySelectorAll(`[data-pane="${pane}"].ssg-col-group-row, [data-pane="${pane}"].ssg-header-row`)];
      out.push(`${pane}: ` + rows.map((r) => { const b = r.getBoundingClientRect(); return `${r.className.split(' ')[0]}@${r.getAttribute('aria-rowindex')} y=${b.top.toFixed(2)}..${b.bottom.toFixed(2)}`; }).join(' | '));
    }
    const cells = ['task', 'plan', 'weekly', 'jan', 'diff'].map((k) => [...document.querySelectorAll(`.ssg-col-group-cell[data-ssg-col-group="${k}"]`)].map((c) => { const b = c.getBoundingClientRect(); return `${k} y=${b.top.toFixed(2)} h=${b.height.toFixed(2)} x=${b.left.toFixed(2)} w=${b.width.toFixed(2)}`; }).join('; '));
    return out.concat(cells).join('\n');
  });
(async () => {
  for (const cfg of [
    { name: 'dsf125', dsf: 1.25 },
    { name: 'dsf150', dsf: 1.5 },
    { name: 'scale08', dsf: 1, url: 'http://127.0.0.1:5605/?scale=0.8' },
    { name: 'forced', dsf: 1, forcedColors: 'active' },
    { name: 'reduced', dsf: 1, reducedMotion: 'reduce' },
  ]) {
    const { browser, page, logs } = await open({ ...cfg, init: resetOnce });
    const sc = await box(page, '.ssg-scroll-container');
    await page.mouse.move(sc.x + sc.width * 0.6, sc.y + sc.height * 0.6);
    await page.mouse.wheel(420, 0);
    await page.waitForTimeout(500);
    await page.mouse.move(5, 5);
    await page.waitForTimeout(200);
    console.log(`\n### ${cfg.name}`);
    console.log(await lines(page));
    await shot(page, `10-${cfg.name}`, { x: 0, y: 40, width: 1400, height: 320 });
    if (cfg.name === 'forced' || cfg.name === 'reduced') {
      const t = await page.evaluate(() => {
        const root = document.querySelector('.ssg-root');
        return `root class=${root.className}`;
      });
      console.log(t);
    }
    console.log(logs.filter((l) => !l.includes('vite') && !l.includes('DevTools')).join('\n'));
    await browser.close();
  }
})();
