// 範囲の飾りの枠がセルの矩形と合うか(並べ替え・絞り込み・列の入れ替え・隠す・固定・横スクロール・取り込みの後)と名札が文字を隠すか
const { chromium } = require('playwright');
const path = require('path');
const { sleep, attachLogs, writeJson } = require('./lib.cjs');
const out = path.join(__dirname, '..', 'out', 'deco-pos');
const BASE = process.env.BASE || 'http://localhost:5676';
const DEFS = {
  review: { rowKeys: ['J-00006', 'J-00007', 'J-00008'], columnKeys: ['qty', 'price'] },
  approve: { rowKeys: ['J-00015', 'J-00016'], columnKeys: ['customer', 'product'] },
  'left-cross': { rowKeys: ['J-00011', 'J-00012'], columnKeys: ['id', 'date', 'customer'] },
  'right-cross': { rowKeys: ['J-00013'], columnKeys: ['note', 'status'] },
};

const check = (page) =>
  page.evaluate((defs) => {
    const res = {};
    const R = (e) => { const r = e.getBoundingClientRect(); return { l: r.left, t: r.top, r: r.right, b: r.bottom }; };
    const removed = new Set([...document.querySelectorAll('.ssg-body-row--removed')].map((r) => r.getAttribute('data-row-key')));
    for (const [id, d] of Object.entries(defs)) {
      const frames = [...document.querySelectorAll(`.ssg-range-decoration[data-ssg-range-decoration="${id}"]`)].map((f) => ({ ...R(f), cls: f.className.replace(/ssg-range-decoration/g, '~'), label: f.querySelector('.ssg-range-decoration-label')?.textContent ?? null }));
      const cells = [];
      for (const row of document.querySelectorAll('.ssg-body-row')) {
        const k = row.getAttribute('data-row-key');
        if (!d.rowKeys.includes(k)) continue;
        for (const c of row.querySelectorAll('[data-ssg-col-key]')) {
          if (!d.columnKeys.includes(c.getAttribute('data-ssg-col-key'))) continue;
          cells.push({ k, col: c.getAttribute('data-ssg-col-key'), removed: removed.has(k), ...R(c) });
        }
      }
      const tol = 2;
      const inside = (c, f) => c.l >= f.l - tol && c.r <= f.r + tol && c.t >= f.t - tol && c.b <= f.b + tol;
      const notCovered = cells.filter((c) => !c.removed && !frames.some((f) => inside(c, f))).map((c) => `${c.k}:${c.col}`);
      const removedCovered = cells.filter((c) => c.removed && frames.some((f) => inside(c, f))).map((c) => `${c.k}:${c.col}`);
      const frameFit = frames.map((f) => {
        const ins = cells.filter((c) => !c.removed && inside(c, f));
        if (!ins.length) return { frame: [f.l, f.t, f.r, f.b].map(Math.round), empty: true };
        const bb = { l: Math.min(...ins.map((c) => c.l)), t: Math.min(...ins.map((c) => c.t)), r: Math.max(...ins.map((c) => c.r)), b: Math.max(...ins.map((c) => c.b)) };
        const diff = Math.max(Math.abs(bb.l - f.l), Math.abs(bb.t - f.t), Math.abs(bb.r - f.r), Math.abs(bb.b - f.b));
        return { cells: ins.length, maxDiff: Math.round(diff * 10) / 10, cls: f.cls, label: f.label };
      });
      res[id] = { frames: frames.length, notCovered, removedCovered, frameFit };
    }
    // 名札と文字の重なり
    const overlaps = [];
    for (const lab of document.querySelectorAll('.ssg-range-decoration-label')) {
      const lr = lab.getBoundingClientRect();
      for (const c of document.querySelectorAll('.ssg-body-cell, .ssg-header-cell')) {
        const walker = document.createTreeWalker(c, NodeFilter.SHOW_TEXT);
        let n;
        while ((n = walker.nextNode())) {
          if (!n.textContent.trim()) continue;
          const range = document.createRange();
          range.selectNodeContents(n);
          for (const tr of range.getClientRects()) {
            if (tr.right > lr.left + 0.5 && tr.left < lr.right - 0.5 && tr.bottom > lr.top + 0.5 && tr.top < lr.bottom - 0.5) {
              // 同じペインで、ラベルより上に描かれているかは問わず記録
              overlaps.push({ label: lab.textContent, text: n.textContent.slice(0, 20), row: c.closest('.ssg-body-row')?.getAttribute('data-row-key') ?? 'header' });
            }
          }
        }
      }
    }
    return { res, overlaps };
  }, DEFS);

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1400, height: 800 }, reducedMotion: 'reduce' });
  const logs = [];
  attachLogs(page, logs);
  await page.goto(`${BASE}/?view=orders&diff=1&deco=1`);
  await page.waitForSelector('.ssg-body-row');
  await sleep(700);
  const g = (fn, arg) => page.evaluate(fn, arg);
  const r = {};
  const shot = (n) => page.screenshot({ path: path.join(out, `${n}.png`) });
  r.A_initial = await check(page); await shot('A-initial');
  await g(() => window.__rd6.handles.orders.current.applyState({ sort: [{ columnKey: 'qty', direction: 'asc' }] }));
  await sleep(500);
  await g(() => window.__rd6.handles.orders.current.revealRow('J-00007', { columnKey: 'qty' }));
  await sleep(400);
  r.B_sort = await check(page); await shot('B-sort');
  await g(() => window.__rd6.handles.orders.current.applyState({ sort: [] }));
  await g(() => window.__rd6.handles.orders.current.applyState({ filters: { globalText: '鈴木' } }));
  await sleep(700);
  r.C_filter = await check(page); await shot('C-filter');
  await g(() => window.__rd6.handles.orders.current.applyState({ filters: { globalText: '' } }));
  await sleep(400);
  // 列の入れ替え: qty を amount の後ろへ・customer を左に固定・price を隠す
  await g(() => {
    const h = window.__rd6.handles.orders.current;
    const cols = h.getState().columns;
    const keys = cols.map((c) => c.key);
    const next = cols.filter((c) => c.key !== 'qty');
    next.splice(next.findIndex((c) => c.key === 'amount') + 1, 0, { key: 'qty' });
    h.applyState({ columns: next });
    return keys;
  });
  await sleep(500);
  await g(() => window.__rd6.handles.orders.current.scrollToRow(0));
  await sleep(300);
  r.D_reorder = await check(page); await shot('D-reorder');
  await g(() => {
    const h = window.__rd6.handles.orders.current;
    const cols = h.getState().columns.map((c) => (c.key === 'price' ? { ...c, visible: false } : c.key === 'customer' ? { ...c, pinned: 'left' } : c));
    h.applyState({ columns: cols });
  });
  await sleep(500);
  r.E_hide_pin = await check(page); await shot('E-hide-pin');
  r.E_cols = await g(() => window.__rd6.handles.orders.current.getState().columns);
  // 狭い幅で横スクロール
  await page.setViewportSize({ width: 820, height: 700 });
  await sleep(400);
  await g(() => {
    const vp = [...document.querySelectorAll('.ssg-root *')].find((e) => e.scrollWidth > e.clientWidth + 20 && getComputedStyle(e).overflowX !== 'visible' && getComputedStyle(e).overflowX !== 'hidden');
    if (vp) vp.scrollLeft = 200;
    return !!vp;
  });
  await sleep(400);
  r.F_hscroll = await check(page); await shot('F-hscroll');
  await page.setViewportSize({ width: 1400, height: 800 });
  await g(() => {
    const h = window.__rd6.handles.orders.current;
    h.applyState({ columns: [{ key: 'id', pinned: 'left' }, { key: 'date' }, { key: 'customer' }, { key: 'product' }, { key: 'qty' }, { key: 'price' }, { key: 'amount' }, { key: 'status', pinned: 'right' }, { key: 'note' }] });
  });
  await sleep(400);
  await page.click('[data-testid="import"]');
  await sleep(900);
  await g(() => window.__rd6.handles.orders.current.scrollToRow(0));
  await sleep(300);
  r.G_import = await check(page); await shot('G-import');
  r.console = logs;
  writeJson(path.join(out, 'results.json'), r);
  for (const [k, v] of Object.entries(r)) {
    if (k === 'console' || k === 'E_cols') continue;
    const bad = Object.entries(v.res).filter(([, x]) => x.notCovered.length || x.removedCovered.length || x.frameFit.some((f) => f.empty || f.maxDiff > 2));
    console.log(k, 'frames', Object.fromEntries(Object.entries(v.res).map(([id, x]) => [id, x.frames + '/' + x.frameFit.map((f) => (f.label ? 'L' : '-') + (f.cls.includes('open-left') ? '<' : '') + (f.cls.includes('open-right') ? '>' : '')).join('')])), 'bad', JSON.stringify(bad).slice(0, 600), 'overlaps', JSON.stringify(v.overlaps));
  }
  console.log('E_cols', JSON.stringify(r.E_cols));
  console.log('console', JSON.stringify(logs));
  await browser.close();
})();
