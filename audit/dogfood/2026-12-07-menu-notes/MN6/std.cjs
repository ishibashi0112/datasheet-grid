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
  await step('rclick-single', () => rclick(3, 'dept'));
  await step('esc', () => page.keyboard.press('Escape'));
  await step('range-rclick-inside', async () => { await drag([2, 'applicant'], [4, 'category']); await rclick(3, 'dept'); });
  await step('insert-above-3', () => item('上に'), async () => ({ first6: (await page.evaluate(() => window.__app.rows().slice(0, 7).map((r) => `${r.id}:${r.claimNo}`))) }));
  await step('undo-insert', () => page.keyboard.press('Control+z'), async () => ({ first6: (await page.evaluate(() => window.__app.rows().slice(0, 6).map((r) => r.id))) }));
  await step('rclick-outside', () => rclick(8, 'amount'));
  await step('copy-outside', () => item('コピー'));
  await step('range-cut-via-menu', async () => { await drag([2, 'applicant'], [3, 'dept']); await rclick(2, 'dept'); await item('切り取り'); });
  await step('paste-via-menu-r10', async () => { await rclick(10, 'applicant'); await item('貼り付け'); }, () => rowsAt([2, 3, 10, 11]));
  await step('undo-paste', () => page.keyboard.press('Control+z'), () => rowsAt([2, 3, 10, 11]));
  await step('clear-contents-r6', async () => { await rclick(6, 'category'); await item('内容を消す'); }, () => rowsAt([6]));
  await step('rclick-note-cell', () => rclick(5, 'amount'));
  await step('edit-note', () => item('メモを編集'));
  await step('type-note', async () => { await page.keyboard.press('End'); await page.keyboard.press('Control+End'); await page.keyboard.press('Enter'); await page.keyboard.type('部長に確認済み'); });
  await step('ctrl-enter-save', () => page.keyboard.press('Control+Enter'));
  await step('shift-f2-new', async () => { await click(9, 'applicant'); await page.keyboard.press('Shift+F2'); });
  await step('ime-compose', async () => {
    const cdp = await page.context().newCDPSession(page);
    await cdp.send('Input.imeSetComposition', { text: 'りょうしゅうしょ', selectionStart: 8, selectionEnd: 8 });
    await sleep(100);
    await page.keyboard.press('Enter'); // 変換中の Enter(確定のつもり。保存しないこと)
    await cdp.send('Input.imeSetComposition', { text: '領収書', selectionStart: 3, selectionEnd: 3 });
    await cdp.send('Input.insertText', { text: '領収書' });
    await page.keyboard.type('なし');
  });
  await step('ime-escape-while-composing', async () => {
    const cdp = await page.context().newCDPSession(page);
    await cdp.send('Input.imeSetComposition', { text: 'かくにん', selectionStart: 4, selectionEnd: 4 });
    await page.keyboard.press('Escape');
    await cdp.send('Input.insertText', { text: '' });
  });
  await step('save-by-outside-click', async () => { await page.mouse.click(700, 20); });
  await step('rclick-readonly-note', () => rclick(7, 'status'));
  await step('view-readonly-note', () => item('メモを見る'));
  await step('readonly-type-esc', async () => { await page.keyboard.type('xyz'); await page.keyboard.press('Escape'); });
  await step('delete-note-r2', async () => { await rclick(2, 'applicant'); await item('メモを削除'); });
  await step('hover-two-notes', async () => { await page.mouse.move(5, 5); const c = await cell(5, 'amount'); await page.mouse.move(c.x, c.y); await sleep(900); });
  await step('filter-by-value', async () => { await rclick(3, 'dept'); await item('で絞り込む'); });
  await step('sort-asc-amount', async () => { const k = await keyAt(0); await rclick(k, 'amount'); await item('昇順'); });
  await step('delete-row-sorted', async () => { const k = await keyAt(1); console.log('   target rowKey', k); await rclick(k, 'applicant'); await item('行を削除'); });
  await step('undo-delete', () => page.keyboard.press('Control+z'));
  await step('insert-below-sorted', async () => { const k = await keyAt(2); console.log('   target rowKey', k); await rclick(k, 'applicant'); await item('下に'); }, async () => page.evaluate(() => { const rows = window.__app.rows(); const i = rows.findIndex((r) => r.id > 100000); return { index: i, around: rows.slice(Math.max(0, i - 1), i + 2).map((r) => r.id) }; }));
  await step('undo-insert-2', () => page.keyboard.press('Control+z'));
  await step('rowheader-rclick', async () => { const k = await keyAt(1); const h = await rowHeader(k); await page.mouse.click(h.x, h.y, { button: 'right' }); });
  await step('esc2', () => page.keyboard.press('Escape'));
  await step('edit-then-revert-menu', async () => { const k = await keyAt(0); await click(k, 'applicant'); await page.keyboard.type('変更テスト'); await page.keyboard.press('Enter'); await rclick(k, 'applicant'); });
  await step('revert-item', () => item('取り消す'));
  await step('paste-external-via-menu', async () => {
    await page.evaluate(() => navigator.clipboard.writeText('貼り 一郎\t開発部'));
    const k = await keyAt(1);
    await rclick(k, 'applicant');
    await item('貼り付け');
  }, async () => page.evaluate(() => { const g = window.__app.grid(); const k = g.getRowKey(1); return window.__app.rows().find((r) => r.id === k); }));
  await step('shift-f10-menu', async () => { const k = await keyAt(2); await click(k, 'dept'); await page.keyboard.press('Shift+F10'); });
  await step('typeahead-letter', async () => { await page.keyboard.press('ArrowDown'); });
  await step('esc3', () => page.keyboard.press('Escape'));
  await step('open-note-api-far', async () => {
    await page.evaluate(() => { const g = window.__app.grid(); return g.openCellNote(g.getRowCounts().shown - 1, g.getColIndex('memo')); });
    await sleep(400);
  });
  await step('esc-note', () => page.keyboard.press('Escape'));
  await step('export', async () => { await page.mouse.click(5, 5); await page.click('[data-testid="export"]'); });
  fs.writeFileSync(path.join(outDir, 'results.json'), JSON.stringify({ results, console: consoleMsgs }, null, 1));
  console.log('CONSOLE', consoleMsgs.length);
  for (const m of consoleMsgs) console.log('  ', m.slice(0, 300));
  await browser.close();
})();
