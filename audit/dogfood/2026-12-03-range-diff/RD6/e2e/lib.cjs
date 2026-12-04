// 実ブラウザで操作するための共通の部品
const fs = require('fs');
const path = require('path');

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function attachLogs(page, sink) {
  page.on('console', (m) => {
    const t = m.text();
    if (/\[vite\]|React DevTools/.test(t)) return;
    sink.push({ type: m.type(), text: t.slice(0, 600) });
  });
  page.on('pageerror', (e) => sink.push({ type: 'pageerror', text: String(e.stack || e.message).slice(0, 800) }));
}

async function cellBox(page, rowKey, colKey, handleName) {
  for (let attempt = 0; attempt < 3; attempt += 1) {
    const box = await page.evaluate(
      ([rk, ck]) => {
        const rows = [...document.querySelectorAll('.ssg-body-row')].filter((r) => r.getAttribute('data-row-key') === String(rk));
        for (const row of rows) {
          const cell = row.querySelector(`[data-ssg-col-key="${ck}"]`);
          if (cell) {
            const r = cell.getBoundingClientRect();
            const cx = r.x + r.width / 2;
            const cy = r.y + r.height / 2;
            const hit = document.elementFromPoint(cx, cy);
            const onTop = !!hit && (hit === cell || cell.contains(hit) || hit.closest('.ssg-range-decoration, .ssg-selection-overlay') !== null);
            return { x: cx, y: cy, w: r.width, h: r.height, left: r.left, top: r.top, text: cell.textContent, cls: cell.className, onTop };
          }
        }
        return null;
      },
      [rowKey, colKey],
    );
    if (box && box.onTop) return box;
    if (box && !handleName) return box;
    if (handleName) {
      await page.evaluate(([n, rk, ck]) => window.__rd6.handles[n].current.revealRow(rk, { columnKey: ck }), [handleName, rowKey, colKey]);
      await sleep(250);
    }
  }
  throw new Error(`セルが見つからない ${rowKey}:${colKey}`);
}

async function clickCell(page, rowKey, colKey, handleName, opts = {}) {
  const b = await cellBox(page, rowKey, colKey, handleName);
  const mods = opts.modifiers || [];
  for (const m of mods) await page.keyboard.down(m);
  await page.mouse.click(b.x, b.y, opts.button ? { button: opts.button } : {});
  for (const m of mods) await page.keyboard.up(m);
  await sleep(80);
  return b;
}

async function dblCell(page, rowKey, colKey, handleName) {
  const b = await cellBox(page, rowKey, colKey, handleName);
  await page.mouse.dblclick(b.x, b.y);
  await sleep(150);
  return b;
}

async function snapshot(page, handleName) {
  return page.evaluate((n) => {
    const h = window.__rd6.handles[n]?.current;
    const uniq = (a) => [...new Set(a)];
    const keyOf = (el) => el.closest('.ssg-body-row')?.getAttribute('data-row-key');
    return {
      changes: h ? h.getChanges() : null,
      unsavedCells: uniq([...document.querySelectorAll('.ssg-body-cell--unsaved')].map((c) => `${keyOf(c)}:${c.getAttribute('data-ssg-col-key')}`)).sort(),
      unsavedRows: uniq([...document.querySelectorAll('.ssg-body-row--unsaved')].map((r) => r.getAttribute('data-row-key'))).sort(),
      addedRows: uniq([...document.querySelectorAll('.ssg-body-row--added')].map((r) => r.getAttribute('data-row-key'))).sort(),
      invalidCells: uniq([...document.querySelectorAll('.ssg-body-cell--invalid')].map((c) => `${keyOf(c)}:${c.getAttribute('data-ssg-col-key')}`)).sort(),
      bottomBar: document.querySelector('.ssg-bar--bottom')?.innerText ?? null,
      topBar: document.querySelector('.ssg-bar--top')?.innerText ?? null,
      summary: document.querySelector('[data-testid="summary"]')?.textContent ?? null,
      message: document.querySelector('[data-testid="message"]')?.textContent ?? null,
      rootClass: document.querySelector('.ssg-root')?.className ?? null,
      canUndo: h?.canUndo?.() ?? null,
      activeCell: h?.getActiveCell?.() ?? null,
    };
  }, handleName);
}

async function cellText(page, rowKey, colKey) {
  return page.evaluate(
    ([rk, ck]) => {
      const rows = [...document.querySelectorAll('.ssg-body-row')].filter((r) => r.getAttribute('data-row-key') === String(rk));
      for (const row of rows) {
        const cell = row.querySelector(`[data-ssg-col-key="${ck}"]`);
        if (cell) return cell.textContent;
      }
      return null;
    },
    [rowKey, colKey],
  );
}

async function takeLog(page) {
  return page.evaluate(() => window.__rd6.log.splice(0));
}

function writeJson(file, data) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, JSON.stringify(data, null, 2));
}

module.exports = { sleep, attachLogs, cellBox, clickCell, dblCell, snapshot, cellText, takeLog, writeJson };