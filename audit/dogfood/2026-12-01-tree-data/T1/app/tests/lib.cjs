// 点検用の共通の部品
const { chromium } = require('playwright');
const path = require('path');

const SHOTS = path.resolve(__dirname, '../../shots');
const BASE = process.env.BASE || 'http://localhost:5631/';

async function open(opts = {}) {
  const browser = await chromium.launch();
  const context = await browser.newContext({
    viewport: opts.viewport || { width: 1400, height: 900 },
    deviceScaleFactor: opts.dsf || 1,
    colorScheme: opts.colorScheme || 'light',
    ...(opts.storageState ? { storageState: opts.storageState } : {}),
  });
  await context.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: BASE });
  const page = await context.newPage();
  const logs = [];
  page.on('console', (m) => {
    const t = m.type();
    if (t === 'debug' || (t === 'info' && /React DevTools/.test(m.text()))) return;
    logs.push(`[${t}] ${m.text()}`);
  });
  page.on('pageerror', (e) => logs.push(`[pageerror] ${e.message}\n${e.stack}`));
  if (opts.clearStorage !== false) {
    await page.goto(BASE + (opts.query || ''));
    await page.evaluate(() => localStorage.clear());
  }
  await page.goto(BASE + (opts.query || ''));
  await page.waitForSelector('.ssg-body-row[data-pane="center"]', { timeout: 20000 });
  await page.waitForTimeout(400);
  return { browser, context, page, logs };
}

const shot = (page, name) => page.screenshot({ path: path.join(SHOTS, name) });

// 描かれている行(中央のペイン)の情報
async function domRows(page) {
  return page.evaluate(() => {
    const rows = [...document.querySelectorAll('.ssg-body-row[data-pane="center"]')];
    return rows
      .map((r) => {
        const cell = (k) => r.querySelector(`[data-ssg-col-key="${k}"]`);
        const tree = r.querySelector('.ssg-tree-cell');
        const indent = tree?.querySelector('.ssg-tree-indent');
        const toggle = tree?.querySelector('.ssg-tree-toggle');
        const val = tree?.querySelector('.ssg-cell-value');
        const text = (k) => (cell(k)?.textContent ?? '').trim();
        return {
          index: Number(r.getAttribute('data-row-index')),
          key: r.getAttribute('data-row-key'),
          level: r.getAttribute('aria-level'),
          expanded: r.getAttribute('aria-expanded'),
          posinset: r.getAttribute('aria-posinset'),
          setsize: r.getAttribute('aria-setsize'),
          treeLevel: r.getAttribute('data-ssg-tree-level'),
          cls: r.className,
          indentPx: indent ? indent.getBoundingClientRect().width : null,
          toggle: toggle ? toggle.getAttribute('aria-expanded') : null,
          toggleLabel: toggle?.getAttribute('aria-label') ?? null,
          valueLeft: val && tree ? Math.round(val.getBoundingClientRect().left - tree.getBoundingClientRect().left) : null,
          name: (val ? val.textContent : text('name')).trim(),
          manager: text('manager'),
          headcount: text('headcount'),
          budget: text('budget'),
          actual: text('actual'),
          rate: text('rate'),
          status: text('status'),
          memo: text('memo'),
          ro: ['headcount', 'budget', 'actual'].map((k) => cell(k)?.getAttribute('aria-readonly') === 'true'),
          unsaved: [...r.querySelectorAll('.ssg-body-cell--unsaved')].map((c) => c.getAttribute('data-ssg-col-key')),
        };
      })
      .sort((a, b) => a.index - b.index);
  });
}

async function appState(page) {
  return page.evaluate(() => ({ rows: window.__app.rows(), state: window.__app.grid().getState() }));
}

const yen = (n) => (n == null ? '' : '¥' + Math.round(n).toLocaleString('en-US'));
const num = (n) => (n == null ? '' : Math.round(n).toLocaleString('en-US'));

// 期待する木。match(row) で絞り込み(当たった行とそこまでの親)、sortKey で並べ替え
function expectedTree(rows, state, opts = {}) {
  const byId = new Map(rows.map((r) => [r.id, r]));
  const children = new Map();
  for (const r of rows) {
    const p = r.parentId != null && byId.has(r.parentId) ? r.parentId : null;
    if (!children.has(p)) children.set(p, []);
    children.get(p).push(r);
  }
  const match = opts.match || null;
  // 見せる行: 当たった行とその祖先
  const shown = new Set();
  const matched = new Set();
  for (const r of rows) {
    if (!match || match(r)) {
      matched.add(r.id);
      let cur = r;
      let g = 0;
      while (cur && !shown.has(cur.id) && g < 20) {
        shown.add(cur.id);
        cur = cur.parentId != null ? byId.get(cur.parentId) : undefined;
        g += 1;
      }
    }
  }
  const kids = (id) => (children.get(id) || []).filter((r) => shown.has(r.id));
  const depth = new Map();
  const agg = new Map();
  const calc = (r, d) => {
    depth.set(r.id, d);
    const ks = kids(r.id);
    if (ks.length === 0) {
      const own = matched.has(r.id) ? r : null;
      const res = { headcount: own ? r.headcount ?? 0 : 0, budget: own ? r.budget ?? 0 : 0, actual: own ? r.actual ?? 0 : 0, leaf: true };
      agg.set(r.id, res);
      return res;
    }
    const s = { headcount: 0, budget: 0, actual: 0, leaf: false };
    for (const k of ks) {
      const c = calc(k, d + 1);
      s.headcount += c.headcount;
      s.budget += c.budget;
      s.actual += c.actual;
    }
    agg.set(r.id, s);
    return s;
  };
  const roots = kids(null);
  for (const r of roots) calc(r, 0);
  const closed = new Set(opts.closed || state.closedTreeRows || []);
  const sortFn = opts.sort || null;
  const order = [];
  const meta = new Map();
  const walk = (list, d) => {
    const sorted = sortFn ? [...list].sort((a, b) => sortFn(a, b, agg)) : list;
    sorted.forEach((r, i) => {
      order.push(r.id);
      const ks = kids(r.id);
      meta.set(r.id, { depth: d, posinset: i + 1, setsize: sorted.length, hasChildren: ks.length > 0 });
      if (ks.length > 0 && !closed.has(r.id)) walk(ks, d + 1);
    });
  };
  walk(roots, 0);
  return { order, meta, agg, byId, matched, shown, closed };
}

// DOM と期待を照らし合わせる。ずれを配列で返す
function compareTree(dom, exp, opts = {}) {
  const errs = [];
  for (const d of dom) {
    const key = exp.order[d.index];
    if (key !== d.key) {
      errs.push(`index ${d.index}: 期待 ${key} / 実際 ${d.key}`);
      continue;
    }
    const m = exp.meta.get(d.key);
    const row = exp.byId.get(d.key);
    const a = exp.agg.get(d.key);
    if (String(m.depth + 1) !== d.level) errs.push(`${d.key}: aria-level ${d.level} 期待 ${m.depth + 1}`);
    if (String(m.depth) !== d.treeLevel) errs.push(`${d.key}: data-ssg-tree-level ${d.treeLevel} 期待 ${m.depth}`);
    if (String(m.posinset) !== d.posinset || String(m.setsize) !== d.setsize)
      errs.push(`${d.key}: posinset/setsize ${d.posinset}/${d.setsize} 期待 ${m.posinset}/${m.setsize}`);
    const expOpen = m.hasChildren ? String(!exp.closed.has(d.key)) : null;
    if (expOpen !== d.expanded) errs.push(`${d.key}: aria-expanded ${d.expanded} 期待 ${expOpen}`);
    if (expOpen !== d.toggle) errs.push(`${d.key}: 印 ${d.toggle} 期待 ${expOpen}`);
    if (d.indentPx != null && Math.abs(d.indentPx - m.depth * (opts.indent || 16)) > 0.6)
      errs.push(`${d.key}: 字下げ ${d.indentPx}px 期待 ${m.depth * (opts.indent || 16)}`);
    if (d.name !== row.name) errs.push(`${d.key}: 名前 ${d.name} 期待 ${row.name}`);
    if (m.hasChildren) {
      if (d.headcount !== num(a.headcount)) errs.push(`${d.key}: 人数 ${d.headcount} 期待 ${num(a.headcount)}`);
      if (d.budget !== yen(a.budget)) errs.push(`${d.key}: 予算 ${d.budget} 期待 ${yen(a.budget)}`);
      if (d.actual !== yen(a.actual)) errs.push(`${d.key}: 実績 ${d.actual} 期待 ${yen(a.actual)}`);
      if (!d.ro.every(Boolean)) errs.push(`${d.key}: 集計のセルが読み取り専用でない ${d.ro}`);
    } else {
      if (d.headcount !== num(row.headcount)) errs.push(`${d.key}: 人数 ${d.headcount} 期待 ${num(row.headcount)}`);
      if (d.budget !== yen(row.budget)) errs.push(`${d.key}: 予算 ${d.budget} 期待 ${yen(row.budget)}`);
      if (d.ro.some(Boolean)) errs.push(`${d.key}: 末端のセルが読み取り専用 ${d.ro}`);
    }
    if (exp.matched && exp.shown) {
      const unmatched = !exp.matched.has(d.key);
      const hasCls = d.cls.includes('ssg-body-row--tree-unmatched');
      if (opts.filtering && unmatched !== hasCls) errs.push(`${d.key}: unmatched の印 ${hasCls} 期待 ${unmatched}`);
    }
  }
  return errs;
}

async function check(page, label, opts = {}) {
  const dom = await domRows(page);
  const { rows, state } = await appState(page);
  const exp = expectedTree(rows, state, opts);
  const errs = compareTree(dom, exp, opts);
  console.log(`[check] ${label}: 描画 ${dom.length} 行 / 見える ${exp.order.length} 行 → ${errs.length === 0 ? 'OK' : 'NG ' + errs.length}`);
  for (const e of errs.slice(0, 12)) console.log('   ', e);
  return { errs, dom, exp, rows, state };
}

// セルの画面の位置
async function cellBox(page, rowKey, colKey) {
  const loc = page.locator(`.ssg-body-row[data-pane="center"][data-row-key="${rowKey}"] [data-ssg-col-key="${colKey}"]`);
  await loc.scrollIntoViewIfNeeded().catch(() => {});
  return loc.boundingBox();
}

async function clickCell(page, rowKey, colKey, opts = {}) {
  const box = await cellBox(page, rowKey, colKey);
  if (!box) throw new Error(`セルが見つからない ${rowKey} ${colKey}`);
  const x = box.x + (opts.x ?? box.width - 12);
  const y = box.y + box.height / 2;
  if (opts.double) await page.mouse.dblclick(x, y);
  else await page.mouse.click(x, y);
  await page.waitForTimeout(opts.wait ?? 150);
}


module.exports = { open, shot, domRows, appState, expectedTree, compareTree, check, cellBox, clickCell, yen, num, SHOTS, BASE };
