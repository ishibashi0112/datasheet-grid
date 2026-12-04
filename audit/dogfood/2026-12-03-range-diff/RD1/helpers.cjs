// Playwright の共通の部品
const { chromium } = require('playwright');

async function launch({ dark = false, width = 1440, height = 900, scale = 1, url = 'http://localhost:5671/' } = {}) {
  const browser = await chromium.launch();
  const context = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: scale, colorScheme: dark ? 'dark' : 'light' });
  await context.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: new URL(url).origin });
  const page = await context.newPage();
  const logs = [];
  page.on('console', (m) => {
    const t = m.text();
    if (t.includes('[vite]') || t.includes('React DevTools')) return;
    logs.push(`[${m.type()}] ${t}`);
  });
  page.on('pageerror', (e) => logs.push(`[pageerror] ${e.message}`));
  await page.goto(url);
  await page.waitForSelector('.ssg-root');
  await page.waitForFunction(() => !!window.__app && !!window.__app.grid());
  await page.waitForTimeout(500);
  return { browser, context, page, logs };
}

// 飾りの枠と範囲のセルの四角を照らし合わせる。見えている所だけ。
async function checkDecorations(page, { ids = null, tolerance = 1.01 } = {}) {
  return page.evaluate(({ ids, tolerance }) => {
    const app = window.__app;
    const decs = app.decorations().filter((d) => !ids || ids.includes(d.id));
    const scroller = document.querySelector('.ssg-scroll-container') || document.querySelector('.ssg-root');
    const header = document.querySelector('.ssg-header') || null;
    const vp = scroller.getBoundingClientRect();
    // 見出しの下端(見えている本体の上端)
    const headerCells = [...document.querySelectorAll('[role="columnheader"]')];
    const headerBottom = Math.max(vp.top, ...headerCells.map((h) => h.getBoundingClientRect().bottom));
    const total = document.querySelector('.ssg-total-row, [data-ssg-total-row]');
    const bodyBottom = total ? Math.min(vp.bottom, total.getBoundingClientRect().top) : vp.bottom;
    const problems = [];
    let checkedCells = 0;
    let checkedFrames = 0;
    const near = (a, b) => Math.abs(a - b) <= tolerance;
    for (const d of decs) {
      const frames = [...document.querySelectorAll(`[data-ssg-range-decoration="${CSS.escape(d.id)}"]`)].map((el) => ({ el, r: el.getBoundingClientRect() }));
      const cells = [];
      for (const rk of d.rowKeys) {
        for (const ck of d.columnKeys) {
          const cell = document.querySelector(`.ssg-body-row[data-row-key="${CSS.escape(String(rk))}"] [data-ssg-col-key="${CSS.escape(ck)}"]`);
          if (!cell) continue;
          const r = cell.getBoundingClientRect();
          const pane = cell.closest('[data-pane]')?.getAttribute('data-pane');
          // ペインの見える範囲
          cells.push({ rk, ck, r, pane });
        }
      }
      // 見えているセル(本体の見える所に完全に入っている)
      const visibleCells = cells.filter((c) => c.r.top >= headerBottom - 0.5 && c.r.bottom <= bodyBottom + 0.5 && c.r.left >= vp.left - 0.5 && c.r.right <= vp.right + 0.5);
      for (const c of visibleCells) {
        checkedCells++;
        const cx = (c.r.left + c.r.right) / 2;
        const cy = (c.r.top + c.r.bottom) / 2;
        const hits = frames.filter((f) => cx > f.r.left && cx < f.r.right && cy > f.r.top && cy < f.r.bottom);
        if (hits.length !== 1) problems.push(`${d.id}: セル ${c.rk}/${c.ck} を覆う枠が ${hits.length} 個`);
      }
      for (const f of frames) {
        const inside = f.r.top >= headerBottom - 0.5 && f.r.bottom <= bodyBottom + 0.5 && f.r.left >= vp.left - 0.5 && f.r.right <= vp.right + 0.5;
        if (!inside) continue;
        checkedFrames++;
        const contained = cells.filter((c) => {
          const cx = (c.r.left + c.r.right) / 2;
          const cy = (c.r.top + c.r.bottom) / 2;
          return cx > f.r.left && cx < f.r.right && cy > f.r.top && cy < f.r.bottom;
        });
        if (contained.length === 0) {
          problems.push(`${d.id}: 範囲のセルを含まない枠 ${JSON.stringify(f.r.toJSON())}`);
          continue;
        }
        const u = {
          left: Math.min(...contained.map((c) => c.r.left)),
          right: Math.max(...contained.map((c) => c.r.right)),
          top: Math.min(...contained.map((c) => c.r.top)),
          bottom: Math.max(...contained.map((c) => c.r.bottom)),
        };
        if (!near(u.left, f.r.left) || !near(u.right, f.r.right) || !near(u.top, f.r.top) || !near(u.bottom, f.r.bottom)) {
          problems.push(`${d.id}: 枠 ${['left', 'top', 'right', 'bottom'].map((k) => Math.round(f.r[k])).join(',')} とセル ${['left', 'top', 'right', 'bottom'].map((k) => Math.round(u[k])).join(',')} がずれる`);
        }
        // 枠の中に範囲でないセルが入っていないか(同じペインの行のセル)
        const others = [...document.querySelectorAll('.ssg-body-row [data-ssg-col-key]')].filter((cell) => {
          const r = cell.getBoundingClientRect();
          const cx = (r.left + r.right) / 2;
          const cy = (r.top + r.bottom) / 2;
          if (!(cx > f.r.left && cx < f.r.right && cy > f.r.top && cy < f.r.bottom)) return false;
          const rk = cell.closest('.ssg-body-row').getAttribute('data-row-key');
          const ck = cell.getAttribute('data-ssg-col-key');
          return !(d.rowKeys.map(String).includes(rk) && d.columnKeys.includes(ck));
        });
        // 固定列のセルが中央の枠の上に重なって見えるだけのこともあるので、同じペインのものだけ数える
        const fPane = f.el.parentElement.querySelector(':scope > .ssg-body-row')?.getAttribute('data-pane') ?? null;
        const samePane = others.filter((cell) => (cell.closest('[data-pane]')?.getAttribute('data-pane') ?? null) === fPane);
        if (samePane.length) problems.push(`${d.id}: 枠の中に範囲でないセル ${samePane.slice(0, 3).map((c) => c.closest('.ssg-body-row').getAttribute('data-row-key') + '/' + c.getAttribute('data-ssg-col-key')).join(' ')}`);
      }
    }
    return { checkedCells, checkedFrames, problems };
  }, { ids, tolerance });
}

// 名札と上の行の文字・列見出しの重なり
async function checkLabels(page) {
  return page.evaluate(() => {
    const out = [];
    const headerCells = [...document.querySelectorAll('[role="columnheader"]')];
    const headerBottom = Math.max(...headerCells.map((h) => h.getBoundingClientRect().bottom));
    const textRects = [];
    for (const span of document.querySelectorAll('.ssg-body-row .ssg-cell-value, .ssg-body-row .ssg-chip, .ssg-body-row [data-ssg-col-key] > span')) {
      const range = document.createRange();
      range.selectNodeContents(span);
      const r = range.getBoundingClientRect();
      if (r.width === 0) continue;
      const row = span.closest('.ssg-body-row');
      textRects.push({ r, rk: row.getAttribute('data-row-key'), ck: span.closest('[data-ssg-col-key]')?.getAttribute('data-ssg-col-key'), text: span.textContent, pane: row.getAttribute('data-pane') });
    }
    for (const label of document.querySelectorAll('.ssg-range-decoration-label')) {
      const lr = label.getBoundingClientRect();
      const frame = label.closest('.ssg-range-decoration');
      const fr = frame.getBoundingClientRect();
      const pane = frame.closest('[data-pane]')?.getAttribute('data-pane');
      const overlaps = textRects.filter((t) => t.r.left < lr.right - 0.5 && t.r.right > lr.left + 0.5 && t.r.top < lr.bottom - 0.5 && t.r.bottom > lr.top + 0.5 && !(t.r.top >= fr.top - 0.5));
      // 見出しに重なる(見出しの下端より上に名札がはみ出す)
      const overHeader = lr.top < headerBottom - 0.5 && fr.top >= headerBottom - 1;
      out.push({ id: frame.dataset.ssgRangeDecoration, text: label.textContent, cls: label.className, label: [lr.left, lr.top, lr.right, lr.bottom].map(Math.round), frame: [fr.left, fr.top, fr.right, fr.bottom].map(Math.round), pane, hidesText: overlaps.map((o) => `${o.rk}/${o.ck}「${o.text}」`), overHeader });
    }
    return out;
  });
}

function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

module.exports = { launch, checkDecorations, checkLabels, sleep };
