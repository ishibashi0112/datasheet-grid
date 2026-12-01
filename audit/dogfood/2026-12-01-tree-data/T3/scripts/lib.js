// Shared helpers for the WBS e2e checks.
const { chromium } = require('playwright');

const BASE = process.env.BASE || 'http://localhost:3633';

async function launch(opts = {}) {
  const browser = await chromium.launch();
  const context = await browser.newContext({
    viewport: opts.viewport || { width: 1400, height: 900 },
    deviceScaleFactor: opts.dsf || 1,
    ...(opts.context || {}),
  });
  if (opts.clipboard) await context.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: BASE });
  const page = await context.newPage();
  const logs = [];
  page.on('console', (m) => {
    const t = m.text();
    if (m.type() === 'info' && t.includes('React DevTools')) return;
    if (t.includes('[HMR]') || t.includes('[Fast Refresh]')) return;
    logs.push(`[${m.type()}] ${t}`);
  });
  page.on('pageerror', (e) => logs.push(`[pageerror] ${e.message}`));
  return { browser, context, page, logs };
}

async function resetServer() {
  await fetch(`${BASE}/api/tasks?reset=1`, { method: 'DELETE', headers: { 'x-delay': '0' } });
  await fetch(`${BASE}/api/prefs`, { method: 'PUT', headers: { 'content-type': 'application/json' }, body: '{}' });
}

async function serverTasks() {
  const r = await fetch(`${BASE}/api/tasks`);
  return (await r.json()).tasks;
}

async function openWbs(page, path = '/wbs') {
  await page.goto(`${BASE}${path}`, { waitUntil: 'networkidle' });
  await page.waitForSelector('.ssg-tree-cell', { timeout: 60000 });
  await page.waitForFunction(() => !!window.__wbsGrid);
  await page.waitForTimeout(300);
}

/** Build tree indexes from flat tasks. */
function indexTree(tasks) {
  const byId = new Map(tasks.map((t) => [t.id, t]));
  const children = new Map();
  const roots = [];
  for (const t of tasks) {
    if (t.parentId && byId.has(t.parentId)) {
      if (!children.has(t.parentId)) children.set(t.parentId, []);
      children.get(t.parentId).push(t);
    } else roots.push(t);
  }
  return { byId, children, roots };
}

function leafDescendants(idx, id) {
  const out = [];
  const walk = (x) => {
    const kids = idx.children.get(x) || [];
    if (kids.length === 0) out.push(idx.byId.get(x));
    else kids.forEach((k) => walk(k.id));
  };
  walk(id);
  return out;
}

/**
 * Expected visible rows. closed = Set of closed ids. filter(task) -> bool for matched (optional).
 * compare(a,b) sibling comparator (optional).
 */
function expectedView(tasks, closed, { filter, compare, filterOpen } = {}) {
  const idx = indexTree(tasks);
  // matched + ancestors
  let visibleSet = null;
  let matched = null;
  if (filter) {
    matched = new Set(tasks.filter(filter).map((t) => t.id));
    visibleSet = new Set();
    for (const id of matched) {
      let cur = idx.byId.get(id);
      while (cur && !visibleSet.has(cur.id)) {
        visibleSet.add(cur.id);
        cur = cur.parentId ? idx.byId.get(cur.parentId) : null;
      }
    }
  }
  const out = [];
  const walk = (nodes, level) => {
    let list = nodes.filter((n) => !visibleSet || visibleSet.has(n.id));
    if (compare) list = [...list].sort((a, b) => compare(a, b, idx));
    list.forEach((n, i) => {
      const kids = (idx.children.get(n.id) || []).filter((k) => !visibleSet || visibleSet.has(k.id));
      const hasChildren = kids.length > 0;
      const closedNow = filter && filterOpen ? !filterOpen(n.id) : closed.has(n.id);
      const open = hasChildren && !closedNow;
      out.push({ id: n.id, level, posinset: i + 1, setsize: list.length, hasChildren, open, matched: matched ? matched.has(n.id) : true, task: n });
      if (open) walk(idx.children.get(n.id) || [], level + 1);
    });
  };
  walk(idx.roots, 0);
  return { rows: out, idx };
}

function expectedAgg(idx, id, matchedFn) {
  let leaves = leafDescendants(idx, id);
  if (matchedFn) leaves = leaves.filter(matchedFn);
  const nums = (k) => leaves.map((l) => l[k]).filter((v) => typeof v === 'number');
  const effort = nums('effort').reduce((a, b) => a + b, 0);
  const prog = nums('progress');
  const avg = prog.length ? prog.reduce((a, b) => a + b, 0) / prog.length : null;
  const starts = leaves.map((l) => l.start).filter(Boolean).sort();
  const ends = leaves.map((l) => l.end).filter(Boolean).sort();
  return { effort, progressAvg: avg, start: starts[0] || '', end: ends.at(-1) || '', leafCount: leaves.length };
}

async function readDom(page) {
  return page.evaluate(() => {
    const rows = {};
    for (const r of document.querySelectorAll('.ssg-body-row[data-row-key]')) {
      const i = Number(r.getAttribute('data-row-index'));
      const pane = r.getAttribute('data-pane');
      const o = (rows[i] ||= { index: i, key: r.getAttribute('data-row-key'), panes: [], cells: {} });
      o.panes.push(pane);
      if (o.key !== r.getAttribute('data-row-key')) o.keyMismatch = true;
      const lvl = r.getAttribute('aria-level');
      if (o.level !== undefined && o.level !== lvl) o.paneAttrMismatch = true;
      o.level = lvl;
      o.expanded = r.getAttribute('aria-expanded');
      o.posinset = r.getAttribute('aria-posinset');
      o.setsize = r.getAttribute('aria-setsize');
      o.treeLevelAttr = r.getAttribute('data-ssg-tree-level');
      o.unmatched = r.classList.contains('ssg-body-row--tree-unmatched');
      for (const c of r.querySelectorAll('[data-ssg-col-key]')) {
        o.cells[c.getAttribute('data-ssg-col-key')] = c.textContent;
      }
      const tc = r.querySelector('.ssg-tree-cell');
      if (tc) {
        o.hasTreeCell = true;
        const ind = tc.querySelector('.ssg-tree-indent');
        o.indentPx = ind ? ind.getBoundingClientRect().width : 0;
        const tg = tc.querySelector('.ssg-tree-toggle');
        o.toggle = tg ? { expanded: tg.getAttribute('aria-expanded'), label: tg.getAttribute('aria-label'), x: tg.getBoundingClientRect().x - tc.getBoundingClientRect().x } : null;
        const content = tc.lastElementChild;
        o.contentX = content ? content.getBoundingClientRect().x - tc.getBoundingClientRect().x : null;
      }
    }
    return Object.values(rows).sort((a, b) => a.index - b.index);
  });
}

const fmtEffort = (n) => (Math.round(n * 10) / 10).toLocaleString('en-US', { maximumFractionDigits: 1 });

/** Compare rendered rows with expected. Returns array of problems. */
function compareView(dom, exp, { checkAgg = true, matchedFn, indent = 16 } = {}) {
  const problems = [];
  for (const d of dom) {
    const e = exp.rows[d.index];
    if (!e) {
      problems.push(`row index ${d.index} (${d.key}) not expected (expected length ${exp.rows.length})`);
      continue;
    }
    if (d.key !== e.id) {
      problems.push(`row ${d.index}: key ${d.key} != expected ${e.id}`);
      continue;
    }
    if (d.keyMismatch) problems.push(`row ${d.index}: panes disagree on key`);
    if (d.paneAttrMismatch) problems.push(`row ${d.index}: panes disagree on aria-level`);
    if (d.level !== String(e.level + 1)) problems.push(`row ${d.index} ${d.key}: aria-level ${d.level} != ${e.level + 1}`);
    if (d.treeLevelAttr !== String(e.level)) problems.push(`row ${d.index} ${d.key}: data-ssg-tree-level ${d.treeLevelAttr} != ${e.level}`);
    if (d.posinset !== String(e.posinset)) problems.push(`row ${d.index} ${d.key}: posinset ${d.posinset} != ${e.posinset}`);
    if (d.setsize !== String(e.setsize)) problems.push(`row ${d.index} ${d.key}: setsize ${d.setsize} != ${e.setsize}`);
    const expExp = e.hasChildren ? String(e.open) : null;
    if (d.expanded !== expExp) problems.push(`row ${d.index} ${d.key}: aria-expanded ${d.expanded} != ${expExp}`);
    if (d.toggle) {
      if (!e.hasChildren) problems.push(`row ${d.index} ${d.key}: has toggle but no children`);
      else if (d.toggle.expanded !== String(e.open)) problems.push(`row ${d.index} ${d.key}: toggle aria-expanded ${d.toggle.expanded} != ${e.open}`);
    } else if (e.hasChildren && d.hasTreeCell) problems.push(`row ${d.index} ${d.key}: no toggle but has children`);
    if (d.indentPx !== undefined && Math.abs(d.indentPx - e.level * indent) > 0.6) problems.push(`row ${d.index} ${d.key}: indent ${d.indentPx} != ${e.level * indent}`);
    if (d.unmatched !== !e.matched) problems.push(`row ${d.index} ${d.key}: unmatched class ${d.unmatched} expected ${!e.matched}`);
    if (d.cells.name !== undefined && !d.cells.name.includes(e.task.name)) problems.push(`row ${d.index} ${d.key}: name cell "${d.cells.name}" != "${e.task.name}"`);
    if (checkAgg && d.cells.effort !== undefined && e.hasChildren) {
      const a = expectedAgg(exp.idx, e.id, matchedFn);
      const effort = d.cells.effort;
      const want = a.leafCount ? fmtEffort(a.effort) : '';
      if (effort !== want) problems.push(`row ${d.index} ${d.key}: effort agg "${effort}" != "${want}"`);
      const pw = a.progressAvg == null ? '' : `Avg${Math.round(a.progressAvg)}%`;
      if (d.cells.progress !== pw) problems.push(`row ${d.index} ${d.key}: progress agg "${d.cells.progress}" != "${pw}"`);
      if (d.cells.start !== a.start) problems.push(`row ${d.index} ${d.key}: start agg "${d.cells.start}" != "${a.start}"`);
      if (d.cells.end !== a.end) problems.push(`row ${d.index} ${d.key}: end agg "${d.cells.end}" != "${a.end}"`);
    }
  }
  return problems;
}

async function gridState(page) {
  return page.evaluate(() => window.__wbsGrid.getState());
}

async function scrollTo(page, top) {
  await page.evaluate((t) => {
    const el = document.querySelector('.ssg-scroll-container');
    el.scrollTop = t;
  }, top);
  await page.waitForTimeout(250);
}

async function cellBox(page, rowKey, colKey) {
  return page.evaluate(
    ({ rowKey, colKey }) => {
      const c = document.querySelector(`.ssg-body-row[data-row-key="${rowKey}"] [data-ssg-col-key="${colKey}"]`);
      if (!c) return null;
      const b = c.getBoundingClientRect();
      return { x: b.x, y: b.y, w: b.width, h: b.height };
    },
    { rowKey, colKey },
  );
}

async function clickCell(page, rowKey, colKey, opts = {}) {
  const b = await cellBox(page, rowKey, colKey);
  if (!b) throw new Error(`cell ${rowKey}/${colKey} not rendered`);
  await page.mouse.click(b.x + (opts.dx ?? b.w - 12), b.y + b.h / 2, opts);
  await page.waitForTimeout(120);
}

async function activeInfo(page) {
  return page.evaluate(() => {
    const g = window.__wbsGrid;
    const a = g.getActiveCell();
    if (!a) return null;
    const r = document.querySelector(`.ssg-body-row[data-row-index="${a.row}"]`);
    return { row: a.row, col: a.col, key: r ? r.getAttribute('data-row-key') : null };
  });
}

module.exports = {
  BASE, launch, resetServer, serverTasks, openWbs, indexTree, leafDescendants, expectedView, expectedAgg,
  readDom, compareView, gridState, scrollTo, cellBox, clickCell, activeInfo, fmtEffort,
};
