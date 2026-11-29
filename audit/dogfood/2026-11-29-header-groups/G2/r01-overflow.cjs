const { open } = require('./lib.cjs');
(async () => {
  for (const q of ['case=overflow', 'case=overflow&clip=1', 'case=colheader']) {
    const { browser, page, logs } = await open(`http://localhost:5602/repro.html?${q}`, { viewport: { width: 700, height: 500 } });
    await page.screenshot({ path: `shots/r01-${q.replace(/[=&]/g, '_')}.png`, clip: { x: 0, y: 0, width: 700, height: 160 } });
    const info = await page.evaluate(() => [...document.querySelectorAll('.ssg-col-group-cell, .ssg-header-row [role="columnheader"]')].map((el) => {
      const t = el.querySelector('.ssg-col-group-toggle, .ssg-header-menu-btn, button[class*="menu"]');
      const r = el.getBoundingClientRect();
      let hit = '';
      if (t) { const tr = t.getBoundingClientRect(); const h = document.elementFromPoint(tr.x + tr.width / 2, tr.y + tr.height / 2); hit = ` toggleHit=<${h?.tagName.toLowerCase()} ${h?.className?.baseVal ?? h?.className}>`; }
      const btn = [...el.querySelectorAll('button')].find((b) => b.textContent === 'Unlock');
      let bt = '';
      if (btn) { const br = btn.getBoundingClientRect(); bt = ` unlockBtn=${Math.round(br.x)}..${Math.round(br.right)} (cell ${Math.round(r.x)}..${Math.round(r.right)})`; }
      return `${el.dataset.ssgColGroup ?? el.textContent.trim().slice(0, 12)}${bt}${hit}`;
    }).filter((s) => s.includes('unlockBtn')));
    console.log(q, '\n  ' + info.join('\n  '));
    console.log(logs.filter((l) => !l.includes('[vite]') && !l.includes('DevTools')).join('\n'));
    await browser.close();
  }
})();
