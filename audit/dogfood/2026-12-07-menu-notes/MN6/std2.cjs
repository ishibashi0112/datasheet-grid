// 標準の項目とメモの版(?app=standard)を実ブラウザで叩く。
// node std.cjs <label> [baseUrl] [extraQuery]
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');
const label = process.argv[2] || 'std';
const base = process.argv[3] || 'http://127.0.0.1:5786/';
const extra = process.argv[4] || '';
const outDir = path.join(__dirname, 'rec', label);
fs.mkdirSync(outDir, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

(async () => {
  const browser = await chromium.launch();
  const context = await browser.newContext({ viewport: { width: 1400, height: 800 }, deviceScaleFactor: 1, locale: 'ja-JP' });
  await context.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: new URL(base).origin });
  const page = await context.newPage();
  const consoleMsgs = [];
  page.on('console', (m) => {
    if (/\[vite\]|React DevTools/.test(m.text())) return;
    consoleMsgs.push(`[${m.type()}] ${m.text()}`);
  });
  page.on('pageerror', (e) => consoleMsgs.push(`[pageerror] ${e.message}`));
  await page.goto(base + '?app=standard&motion=off' + extra, { waitUntil: 'networkidle' });
  await page.waitForSelector('.ssg-body-cell');
  await sleep(400);
  let n = 0;
  let logSeen = 0;
  const results = [];

  async function cell(rowKey, colKey, root = '.grid-area') {
    const b = await page.locator(`${root} [data-row-key="${rowKey}"] [data-ssg-col-key="${colKey}"]`).first().boundingBox();
    if (!b) throw new Error(`no cell ${rowKey}/${colKey}`);
    return { x: b.x + b.width / 2, y: b.y + b.height / 2, b };
  }
  const click = async (r, c, o) => { const p = await cell(r, c); await page.mouse.click(p.x, p.y, o); };
  const rclick = (r, c) => click(r, c, { button: 'right' });
  async function rowHeader(rowKey) {
    const b = await page.locator(`.grid-area [data-pane="left"][data-row-key="${rowKey}"] [role="rowheader"]`).first().boundingBox();
    return { x: b.x + b.width - 8, y: b.y + b.height / 2 };
  }
  async function drag(from, to) {
    const a = await cell(...from); const b = await cell(...to);
    await page.mouse.move(a.x, a.y); await page.mouse.down();
    await page.mouse.move(b.x, b.y, { steps: 6 }); await page.mouse.up();
  }
  async function item(text, exact = false) {
    const loc = page.locator('[role="menu"] [role^="menuitem"]').filter({ hasText: exact ? new RegExp(`^${text}`) : text }).first();
    const b = await loc.boundingBox({ timeout: 3000 });
    await page.mouse.click(b.x + b.width / 2, b.y + b.height / 2);
  }
  async function snap(name, extraFn) {
    await sleep(300);
    const s = await page.evaluate((logSeen) => {
      const app = window.__app;
      const grid = app.grid();
      const a = document.activeElement;
      const menus = [...document.querySelectorAll('[role="menu"]')].map((m) => {
        const r = m.getBoundingClientRect();
        return {
          rect: [r.x, r.y, r.width, r.height].map(Math.round),
          items: [...m.querySelectorAll('[role^="menuitem"], [role="separator"], .ssg-menu-section-label')].map((i) => {
            if (i.getAttribute('role') === 'separator') return '---';
            const dis = i.hasAttribute('disabled') || i.getAttribute('aria-disabled') === 'true';
            const keys = i.getAttribute('aria-keyshortcuts');
            const sc = i.querySelector('.ssg-menu-shortcut, [class*="shortcut"]');
            return `${dis ? '(x)' : ''}${i.querySelector('.ssg-menu-label')?.textContent ?? i.textContent.trim()}${sc ? ' [' + sc.textContent + ']' : ''}${keys ? ' {' + keys + '}' : ''}${i.className.includes('danger') ? ' !danger' : ''}`;
          }),
        };
      });
      const dlg = [...document.querySelectorAll('[role="dialog"]')].map((d) => {
        const r = d.getBoundingClientRect();
        const ta = d.querySelector('textarea');
        return { label: d.getAttribute('aria-label') ?? d.getAttribute('aria-labelledby'), rect: [r.x, r.y, r.width, r.height].map(Math.round), text: ta?.value, readOnly: ta?.readOnly, buttons: [...d.querySelectorAll('button')].map((b) => b.textContent.trim()) };
      });
      return {
        log: window.__log.slice(logSeen),
        logLen: window.__log.length,
        active: a ? `${a.tagName.toLowerCase()}|${a.getAttribute('role') ?? ''}|${a.getAttribute('aria-label') ?? (a.textContent || '').trim().slice(0, 20)}` : null,
        menus,
        dialogs: dlg,
        tooltip: [...document.querySelectorAll('.ssg-tooltip--visible')].map((t) => t.textContent),
        rowsLen: app.rows().length,
        activeCell: grid.getActiveCell(),
        selection: grid.getSelection()?.ranges ?? grid.getSelection(),
        notes: app.notes(),
        filters: grid.getState().filters,
        sort: grid.getState().sort,
        noteMarks: [...document.querySelectorAll('.grid-area .ssg-body-cell--has-note')].map((c) => `${c.closest('[data-row-key]').getAttribute('data-row-key')}/${c.getAttribute('data-ssg-col-key')}`),
      };
    }, logSeen);
    logSeen = s.logLen; delete s.logLen;
    try { s.clipboard = await page.evaluate(() => navigator.clipboard.readText()); } catch (e) { s.clipboard = 'ERR ' + e.message; }
    if (extraFn) s.extra = await extraFn();
    const id = String(n++).padStart(2, '0');
    await page.screenshot({ path: path.join(outDir, `${id}-${name}.png`) });
    results.push({ id, name, ...s });
    const brief = { log: s.log.map((l) => l.type), active: s.active, menus: s.menus.map((m) => m.items), dialogs: s.dialogs, rows: s.rowsLen, ac: s.activeCell, clip: s.clipboard.slice(0, 60), tip: s.tooltip };
    console.log(`${id} ${name}`, JSON.stringify(brief));
    return s;
  }
  const rowsAt = (keys) => page.evaluate((keys) => window.__app.rows().filter((r) => keys.includes(r.id)), keys);
  const keyAt = (i) => page.evaluate((i) => window.__app.grid().getRowKey(i), i);
  const step = async (name, fn, extraFn) => { try { await fn(); } catch (e) { console.log('ERR', name, e.message); } return snap(name, extraFn); };

  await snap('load');
  const mode = process.env.MODE || 'a';
  if (mode === 'a') {
    await step('edit-ascii', async () => { await click(4, 'applicant'); await page.keyboard.press('F2'); await page.keyboard.press('Control+a'); await page.keyboard.type('Revised'); await page.keyboard.press('Enter'); });
    await step('rclick-edited', () => rclick(4, 'applicant'));
    await step('revert-cell', () => item('このセルの変更を取り消す'), () => rowsAt([4]));
    await step('cut-menu-dotted', async () => { await drag([2, 'dept'], [3, 'category']); await rclick(2, 'dept'); await item('切り取り'); });
    await step('esc-cut', () => page.keyboard.press('Escape'));
    await step('note-follow-sort', async () => { await rclick(5, 'amount'); await item('降順'); }, async () => page.evaluate(() => { const g = window.__app.grid(); return { r5: g.getViewRowIndex(5), r2: g.getViewRowIndex(2), r7: g.getViewRowIndex(7) }; }));
    await step('sort-off', async () => { await rclick(await keyAt(0), 'amount'); await item('降順'); });
    await step('delete-row-with-note', async () => { await rclick(2, 'applicant'); await item('行を削除'); });
    await step('undo-delete-row-with-note', () => page.keyboard.press('Control+z'));
    await step('note-then-ctrl-z', async () => { await click(3, 'applicant'); await page.keyboard.press('Shift+F2'); await page.keyboard.type('note A'); await page.keyboard.press('Control+Enter'); await page.keyboard.press('Control+z'); });
    await step('note-open-then-grid-scroll', async () => { await click(4, 'category'); await page.keyboard.press('Shift+F2'); await page.keyboard.type('scroll save'); const c = await cell(8, 'dept'); await page.mouse.move(c.x, c.y); await page.mouse.wheel(0, 200); await sleep(400); });
    await step('scroll-back', async () => { await page.mouse.wheel(0, -1000); await sleep(300); });
    await step('note-open-then-rclick-other', async () => { await click(5, 'category'); await page.keyboard.press('Shift+F2'); await page.keyboard.type('rclick save'); await rclick(9, 'dept'); });
    await step('esc-menu', () => page.keyboard.press('Escape'));
    await step('note-tab-cycle', async () => { await click(6, 'category'); await page.keyboard.press('Shift+F2'); await page.keyboard.type('tab'); await page.keyboard.press('Tab'); await page.keyboard.press('Tab'); await page.keyboard.press('Tab'); });
    await step('note-esc-after-tab', () => page.keyboard.press('Escape'));
    await step('note-right-edge', async () => { await click(8, 'status'); await page.keyboard.press('Shift+F2'); });
    await step('note-right-edge-esc', () => page.keyboard.press('Escape'));
    await step('note-long-text', async () => { await click(10, 'applicant'); await page.keyboard.press('Shift+F2'); await page.keyboard.type('long '.repeat(80)); for (let i = 0; i < 12; i++) await page.keyboard.press('Enter'); await page.keyboard.type('end'); });
    await step('note-long-save', () => page.keyboard.press('Control+Enter'));
    await step('hover-long-note', async () => { const c = await cell(10, 'applicant'); await page.mouse.move(c.x, c.y); await sleep(900); });
    await step('dialog-grid', async () => { await page.mouse.move(5, 5); await page.click('[data-testid="open-dialog"]'); await sleep(300); const c = await cell(2, 'item', 'dialog'); await page.mouse.click(c.x, c.y, { button: 'right' }); });
    await step('dialog-insert-below', () => item('下に行を挿入'), () => page.evaluate(() => window.__app.lines().map((l) => l.id)));
    await step('dialog-undo', () => page.keyboard.press('Control+z'), () => page.evaluate(() => window.__app.lines().map((l) => l.id)));
    await step('dialog-close', async () => { await page.keyboard.press('Escape'); await sleep(100); if (await page.evaluate(() => document.querySelector('dialog').open)) await page.click('[data-testid="close-dialog"]'); });
  }
  if (mode === 'fail') {
    await step('note-add-fail', async () => { await click(3, 'applicant'); await page.keyboard.press('Shift+F2'); await page.keyboard.type('will fail'); await page.keyboard.press('Control+Enter'); });
    await step('note-retype-while-pending', async () => { await page.keyboard.press('Shift+F2'); await page.keyboard.press('Control+a'); await page.keyboard.type('second try'); await page.keyboard.press('Control+Enter'); });
    await step('after-fail', async () => { await sleep(1500); });
  }
  if (mode === 'ro') {
    await step('ro-rclick', () => rclick(3, 'applicant'));
    await step('ro-add-note', () => item('メモを追加'));
    await step('ro-save-note', async () => { await page.keyboard.type('ro note'); await page.keyboard.press('Control+Enter'); });
    await step('ro-rowheader', async () => { const h = await rowHeader(4); await page.mouse.click(h.x, h.y, { button: 'right' }); });
    await step('ro-esc', () => page.keyboard.press('Escape'));
  }
  fs.writeFileSync(path.join(outDir, 'results.json'), JSON.stringify({ results, console: consoleMsgs }, null, 1));
  console.log('CONSOLE', consoleMsgs.length);
  for (const m of consoleMsgs) console.log('  ', m.slice(0, 300));
  await browser.close();
})();
