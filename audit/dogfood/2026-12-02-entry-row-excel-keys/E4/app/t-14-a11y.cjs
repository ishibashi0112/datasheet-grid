const { open, changes, active, rowsLen, focusInfo, SHOTS } = require('./t-common.cjs');
const fs = require('fs');
const axeSrc = fs.readFileSync(require.resolve('axe-core/axe.min.js'), 'utf8');
(async () => {
  const { browser, page, logs } = await open();
  const k = page.keyboard;
  await page.addScriptTag({ content: axeSrc });
  const axe = async (label) => {
    const r = await page.evaluate(async () => {
      const res = await window.axe.run(document.querySelector('.ssg-root'), { resultTypes: ['violations'] });
      return res.violations.map((v) => ({ id: v.id, impact: v.impact, n: v.nodes.length, sample: v.nodes.slice(0, 2).map((n) => n.html.slice(0, 160) + ' :: ' + n.failureSummary.replace(/\n/g, ' ').slice(0, 200)) }));
    });
    console.log('AXE', label, JSON.stringify(r, null, 1));
  };
  const aria = async (label) => {
    const r = await page.evaluate(() => {
      const g = document.querySelector('[role=grid]');
      const rows = [...document.querySelectorAll('[role=row]')].slice(-12);
      return {
        rowcount: g.getAttribute('aria-rowcount'),
        rows: rows.map((r) => {
          const h = r.querySelector('[role=rowheader]');
          return `${r.getAttribute('aria-rowindex')} ${r.className.replace(/ssg-/g, '').slice(0, 60)} nr=${r.getAttribute('data-ssg-new-row')} sel=${r.getAttribute('aria-selected')} hdr=${h ? JSON.stringify({ label: h.getAttribute('aria-label'), desc: h.getAttribute('aria-description'), text: h.textContent, hidden: [...h.querySelectorAll('[aria-hidden=true]')].map((x) => x.textContent).join('') }) : '-'}`;
        }),
        activedesc: document.querySelector('.ssg-shell')?.getAttribute('aria-activedescendant'),
        activeCell: (() => { const id = document.querySelector('.ssg-shell')?.getAttribute('aria-activedescendant'); const c = id && document.getElementById(id); return c ? { role: c.getAttribute('role'), colindex: c.getAttribute('aria-colindex'), ro: c.getAttribute('aria-readonly'), text: c.textContent, desc: c.getAttribute('aria-description'), rowindex: c.closest('[role=row]')?.getAttribute('aria-rowindex') } : null; })(),
      };
    });
    console.log('ARIA', label, JSON.stringify(r, null, 1));
  };
  await axe('top');
  for (let n = 0; n < 7; n++) await k.press('Tab');
  await k.press('ArrowDown'); await k.press('Control+End'); await k.press('ArrowDown'); await k.press('Home');
  await page.waitForTimeout(200);
  await aria('empty new row active');
  await axe('empty new row');
  await k.type('2026-12-18'); await k.press('Tab');
  await aria('draft');
  await axe('draft');
  await k.press('Enter'); await k.press('ArrowDown'); await k.press('Enter');
  await k.press('ArrowUp');
  await page.waitForTimeout(100);
  await aria('added row active');
  await axe('added row');
  // 編集中
  await k.press('ArrowDown'); await k.type('2026');
  await axe('editing new row');
  await k.press('Escape');
  await browser.close();
  console.log(logs.filter((l) => !/vite|DevTools/.test(l)).join('\n'));
})();
