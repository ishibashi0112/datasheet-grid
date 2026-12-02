// 点検用の共通の部品
const { chromium } = require('playwright');
const SHOTS = require('path').resolve(__dirname, '../../shots');
const BASE = process.env.BASE || 'http://127.0.0.1:5636';

async function launch({ query = '?initial=off', viewport = { width: 1500, height: 900 }, scale = 1, clearStorage = true } = {}) {
  const browser = await chromium.launch();
  const context = await browser.newContext({ viewport, deviceScaleFactor: scale });
  await context.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: BASE });
  const page = await context.newPage();
  const logs = [];
  page.on('console', (m) => {
    const t = m.type();
    if (t === 'debug') return;
    const text = m.text();
    if (text.includes('React DevTools')) return;
    logs.push(`[${t}] ${text}`);
  });
  page.on('pageerror', (e) => logs.push(`[pageerror] ${e.message}`));
  if (clearStorage) {
    await page.goto(BASE + '/?initial=off');
    await page.evaluate(() => localStorage.clear());
  }
  await page.goto(BASE + '/' + query);
  await page.waitForSelector('.ssg-tree-cell');
  await page.waitForTimeout(500);
  return { browser, context, page, logs };
}

// 自分のデータから求めた木(rows と getState().closedTreeRows)と、描いた DOM を比べる
async function checkTree(page, label = '') {
  const res = await page.evaluate(() => {
    const rows = window.__rows;
    const grid = window.__grid;
    const byId = new Map(rows.map((r) => [r.id, r]));
    const inCycle = new Set();
    for (const r of rows) {
      let cur = r.managerId;
      const seen = new Set();
      while (cur != null && byId.has(cur)) {
        if (cur === r.id) {
          inCycle.add(r.id);
          break;
        }
        if (seen.has(cur)) break;
        seen.add(cur);
        cur = byId.get(cur).managerId;
      }
    }
    // 循環は rows の先頭に近い 1 行だけを一番上に置く(実装の動きに合わせた期待)
    const indexOf = new Map(rows.map((r, i) => [r.id, i]));
    const cut = new Set();
    const done = new Set();
    for (const id of inCycle) {
      if (done.has(id)) continue;
      const members = [id];
      let cur = byId.get(id).managerId;
      while (cur !== id) {
        members.push(cur);
        cur = byId.get(cur).managerId;
      }
      members.forEach((m) => done.add(m));
      cut.add(members.reduce((a, b) => (indexOf.get(a) < indexOf.get(b) ? a : b)));
    }
    const parentOf = (r) => (cut.has(r.id) || r.managerId == null || !byId.has(r.managerId) ? null : r.managerId);
    const children = new Map();
    const roots = [];
    for (const r of rows) {
      const p = parentOf(r);
      if (p == null) roots.push(r);
      else {
        if (!children.has(p)) children.set(p, []);
        children.get(p).push(r);
      }
    }
    const closed = new Set((grid.getState().closedTreeRows ?? []).map(String));
    const leafSum = new Map();
    const sumOf = (r) => {
      if (leafSum.has(r.id)) return leafSum.get(r.id);
      const kids = children.get(r.id);
      let s;
      if (!kids) s = r.salary ?? 0;
      else s = kids.reduce((acc, k) => acc + sumOf(k), 0);
      leafSum.set(r.id, s);
      return s;
    };
    const expected = [];
    const walk = (list, level) => {
      list.forEach((r, i) => {
        const kids = children.get(r.id);
        const open = !!kids && !closed.has(r.id);
        expected.push({ key: r.id, level, posinset: i + 1, setsize: list.length, hasChildren: !!kids, open, sum: kids ? sumOf(r) : r.salary, name: r.name });
        if (open) walk(kids, level + 1);
      });
    };
    walk(roots, 0);
    const errors = [];
    const tg = document.querySelector('[role="treegrid"]');
    const rowcount = Number(tg?.getAttribute('aria-rowcount'));
    if (rowcount !== expected.length + 1) errors.push(`aria-rowcount ${rowcount} != 期待 ${expected.length + 1}`);
    const domRows = [...document.querySelectorAll('.ssg-body-row[data-pane="center"][data-row-key]')];
    for (const el of domRows) {
      const idx = Number(el.getAttribute('data-row-index'));
      const exp = expected[idx];
      const key = el.getAttribute('data-row-key');
      if (!exp) {
        errors.push(`行 ${idx}(${key})は期待に無い`);
        continue;
      }
      const lvl = Number(el.getAttribute('aria-level'));
      const ps = Number(el.getAttribute('aria-posinset'));
      const ss = Number(el.getAttribute('aria-setsize'));
      const ex = el.getAttribute('aria-expanded');
      const tl = el.getAttribute('data-ssg-tree-level');
      const e = [];
      if (key !== exp.key) e.push(`key ${key} != ${exp.key}`);
      if (lvl !== exp.level + 1) e.push(`aria-level ${lvl} != ${exp.level + 1}`);
      if (tl !== String(exp.level)) e.push(`data-ssg-tree-level ${tl} != ${exp.level}`);
      if (ps !== exp.posinset) e.push(`posinset ${ps} != ${exp.posinset}`);
      if (ss !== exp.setsize) e.push(`setsize ${ss} != ${exp.setsize}`);
      const expEx = exp.hasChildren ? String(exp.open) : null;
      if (ex !== expEx) e.push(`aria-expanded ${ex} != ${expEx}`);
      const cell = el.querySelector('.ssg-tree-cell');
      // 木の列は左の固定ペインではなく中央にある
      if (cell) {
        const toggle = cell.querySelector('.ssg-tree-toggle');
        if (exp.hasChildren && !toggle) e.push('印が無い');
        if (!exp.hasChildren && toggle) e.push('子が無いのに印がある');
        if (toggle && toggle.getAttribute('aria-expanded') !== String(exp.open)) e.push(`印の aria-expanded ${toggle.getAttribute('aria-expanded')}`);
        const indent = cell.querySelector('.ssg-tree-indent');
        const iw = indent ? indent.getBoundingClientRect().width : 0;
        const cs = getComputedStyle(document.querySelector('.ssg-root') || document.body).getPropertyValue('--ssg-tree-indent');
        const unit = parseFloat(cs) || 16;
        if (Math.abs(iw - unit * exp.level) > 0.6) e.push(`字下げ ${iw}px != ${unit * exp.level}px`);
      }
      const sal = el.querySelector('[data-ssg-col-key="salary"]');
      if (sal) {
        const n = Number((sal.textContent || '').replace(/[^0-9.-]/g, ''));
        const want = exp.sum ?? 0;
        if ((sal.textContent || '').trim() === '' ? want !== 0 && exp.sum != null : n !== want) e.push(`年収 ${sal.textContent} != ${want}`);
      }
      if (e.length) errors.push(`行 ${idx}(${key} ${exp.name}): ${e.join(', ')}`);
    }
    return { errors: errors.slice(0, 20), errorCount: errors.length, checked: domRows.length, visible: expected.length, roots: roots.length, cycles: [...cut] };
  });
  const ok = res.errorCount === 0;
  console.log(`${ok ? 'OK ' : 'NG '} [木] ${label}: 見えている ${res.visible} 行 / 描いた ${res.checked} 行 / 一番上 ${res.roots}${res.cycles.length ? ` / 循環 ${res.cycles.join(',')}` : ''}`);
  if (!ok) for (const e of res.errors) console.log('    ' + e);
  return res;
}

async function cellBox(page, rowKey, colKey) {
  const loc = page.locator(`.ssg-body-row[data-row-key="${rowKey}"] [data-ssg-col-key="${colKey}"]`).first();
  return loc.boundingBox();
}

async function clickCell(page, rowKey, colKey, opts = {}) {
  const b = await cellBox(page, rowKey, colKey);
  if (!b) throw new Error(`セルが無い ${rowKey} ${colKey}`);
  await page.mouse.click(b.x + (opts.dx ?? b.width - 20), b.y + b.height / 2, opts);
  return b;
}

async function active(page) {
  return page.evaluate(() => {
    const el = document.querySelector('.ssg-body-cell[aria-selected="true"], .ssg-body-cell--active');
    const g = window.__grid;
    const ac = g.getActiveCell?.();
    return { ac, sel: g.getSelection?.() };
  });
}

function shot(page, name) {
  return page.screenshot({ path: `${SHOTS}/${name}.png` });
}

module.exports = { launch, checkTree, cellBox, clickCell, active, shot, SHOTS, BASE };