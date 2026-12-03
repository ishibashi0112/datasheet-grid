// 共通の小道具
const path = require('path');
const fs = require('fs');

const ROOT = path.resolve(__dirname, '../..');
const BASE = process.env.BASE || 'http://localhost:5656';

function bodyCell(page, rowKey, colKey) {
  return page.locator(`.ssg-body-row:not(.ssg-pinned-row)[data-row-key="${rowKey}"] [data-ssg-col-key="${colKey}"]`).first();
}

async function snapshot(page, opts = {}) {
  return page.evaluate((opts) => {
    const rows = new Map();
    for (const row of document.querySelectorAll('.ssg-body-row, .ssg-pinned-row, .ssg-total-row, .ssg-label-row, .ssg-group-row')) {
      const key = row.getAttribute('data-row-key') ?? row.getAttribute('data-ssg-pinned') ?? (row.className.includes('label') ? `label@${row.getAttribute('data-row-index')}` : row.className);
      const id = `${row.className.includes('ssg-pinned-row') ? 'pinned:' : ''}${row.className.includes('ssg-total-row') ? 'total:' : ''}${key}`;
      const entry = rows.get(id) ?? { id, index: row.getAttribute('data-row-index'), y: Number(/translateY\(([-\d.]+)px\)/.exec(row.getAttribute('style') || '')?.[1] ?? NaN), cls: new Set(), cells: {} };
      for (const c of row.className.split(/\s+/)) if (c && !c.startsWith('ssg-motion')) entry.cls.add(c);
      for (const cell of row.querySelectorAll('[role="gridcell"], [role="rowheader"]')) {
        const k = cell.getAttribute('data-ssg-col-key') ?? (cell.getAttribute('role') === 'rowheader' ? '#' : `c${cell.getAttribute('aria-colindex')}`);
        const classes = [...cell.classList].filter((c) => !/active|selected|hover|focus|motion|flash|copied|reused/.test(c)).sort().join(' ');
        entry.cells[k] = { text: cell.innerText.replace(/\s+/g, ' ').trim(), cls: classes, ro: cell.getAttribute('aria-readonly') ?? undefined };
      }
      if (!entry.label && row.className.includes('label')) entry.label = row.innerText.replace(/\s+/g, ' ').trim();
      rows.set(id, entry);
    }
    const list = [...rows.values()].map((r) => ({ ...r, cls: [...r.cls].sort().join(' ') }));
    list.sort((a, b) => (a.y || 0) - (b.y || 0));
    const bars = [...document.querySelectorAll('.ssg-bar, .ssg-bottom-bar, .ssg-top-bar, [class*="ssg-bar"]')].map((b) => b.innerText.replace(/\s+/g, ' ').trim()).filter(Boolean);
    const headers = [...document.querySelectorAll('[role="columnheader"]')].map((h) => h.innerText.replace(/\s+/g, ' ').trim());
    return { rows: opts.maxRows ? list.slice(0, opts.maxRows) : list, bars: [...new Set(bars)], headers };
  }, opts);
}

async function takeLog(page) {
  return page.evaluate(() => {
    const out = window.__log.map(({ type, payload }) => ({ type, payload }));
    window.__log.length = 0;
    return out;
  });
}

async function changes(page) {
  return page.evaluate(() => {
    const c = window.__grid?.getChanges?.();
    if (!c) return null;
    return JSON.parse(JSON.stringify(c));
  });
}

async function dragFill(page, toLocator) {
  const handle = page.locator('.ssg-fill-handle').first();
  const box = await handle.boundingBox();
  if (!box) throw new Error('fill handle not found');
  const to = await toLocator.boundingBox();
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width / 2, box.y + 20, { steps: 3 });
  await page.mouse.move(to.x + to.width / 2, to.y + to.height / 2, { steps: 8 });
  await page.waitForTimeout(100);
  await page.mouse.up();
  await page.waitForTimeout(300);
}

function setupPage(page, sink) {
  page.on('console', (m) => {
    const t = m.text();
    if (/\[vite\]|React DevTools/.test(t)) return;
    sink.push(`[${m.type()}] ${t}`);
  });
  page.on('pageerror', (e) => sink.push(`[pageerror] ${e.message}`));
}

function writeJson(name, data) {
  const dir = path.join(ROOT, 'results');
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, name), JSON.stringify(data, null, 1));
}

module.exports = { ROOT, BASE, bodyCell, snapshot, takeLog, changes, dragFill, setupPage, writeJson };
