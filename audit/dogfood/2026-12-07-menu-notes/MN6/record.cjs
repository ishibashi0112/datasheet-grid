// 1.17.0 までの書き方のアプリを同じ操作で叩き、各段の結果を記録する。
// node record.cjs <label> <baseUrl> [query]
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');

const label = process.argv[2];
const base = process.argv[3] || 'http://127.0.0.1:5786/';
const query = process.argv[4] || '?motion=off';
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
    const t = m.text();
    if (/\[vite\]|React DevTools/.test(t)) return;
    consoleMsgs.push({ type: m.type(), text: t });
  });
  page.on('pageerror', (e) => consoleMsgs.push({ type: 'pageerror', text: e.message }));
  await page.addInitScript(() => {
    window.__ctx = [];
    window.addEventListener('contextmenu', (e) => {
      const t = e.target;
      window.__ctx.push({
        defaultPrevented: e.defaultPrevented,
        target: t && t.closest ? (t.closest('[data-ssg-col-key]')?.getAttribute('data-ssg-col-key') ?? t.className) : String(t),
      });
    });
  });
  await page.goto(base + query, { waitUntil: 'networkidle' });
  await page.waitForSelector('.ssg-body-cell');
  await sleep(500);

  const steps = [];
  let logSeen = 0;
  let ctxSeen = 0;

  async function cell(rowKey, colKey, root = 'body') {
    const loc = page.locator(`${root} [data-row-key="${rowKey}"] [data-ssg-col-key="${colKey}"]`).first();
    const box = await loc.boundingBox();
    if (!box) throw new Error(`cell not found ${rowKey}/${colKey}`);
    return { x: box.x + box.width / 2, y: box.y + box.height / 2, box };
  }
  async function rowHeader(rowKey) {
    const loc = page.locator(`[data-pane="left"][data-row-key="${rowKey}"] [role="rowheader"]`).first();
    const box = await loc.boundingBox();
    return { x: box.x + box.width - 8, y: box.y + box.height / 2 };
  }
  async function click(rowKey, colKey, opts) {
    const c = await cell(rowKey, colKey);
    await page.mouse.click(c.x, c.y, opts);
  }
  async function rclick(rowKey, colKey) {
    const c = await cell(rowKey, colKey);
    await page.mouse.click(c.x, c.y, { button: 'right' });
  }
  async function drag(from, to) {
    const a = await cell(...from);
    const b = await cell(...to);
    await page.mouse.move(a.x, a.y);
    await page.mouse.down();
    await page.mouse.move((a.x + b.x) / 2, (a.y + b.y) / 2, { steps: 4 });
    await page.mouse.move(b.x, b.y, { steps: 4 });
    await page.mouse.up();
  }
  async function menuItem(text) {
    const loc = page.locator('[role="menu"] [role^="menuitem"]', { hasText: text }).first();
    const box = await loc.boundingBox();
    if (!box) throw new Error('menu item not found: ' + text);
    await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
  }

  async function capture(name) {
    await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
    await sleep(250);
    const snap = await page.evaluate(({ logSeen, ctxSeen }) => {
      const app = window.__app;
      const grid = app.grid();
      const a = document.activeElement;
      const desc = (el) =>
        el
          ? {
              tag: el.tagName.toLowerCase(),
              role: el.getAttribute('role'),
              label: el.getAttribute('aria-label'),
              cls: (el.getAttribute('class') || '').slice(0, 80),
              text: (el.textContent || '').trim().slice(0, 40),
              rowKey: el.closest('[data-row-key]')?.getAttribute('data-row-key') ?? null,
              col: el.closest('[data-ssg-col-key]')?.getAttribute('data-ssg-col-key') ?? null,
            }
          : null;
      const menus = [...document.querySelectorAll('[role="menu"]')].map((m) => {
        const r = m.getBoundingClientRect();
        return {
          label: m.getAttribute('aria-label'),
          parent: m.parentElement ? `${m.parentElement.tagName.toLowerCase()}.${(m.parentElement.className || '').toString().slice(0, 40)}` : null,
          inDialog: !!m.closest('dialog'),
          rect: [Math.round(r.x), Math.round(r.y), Math.round(r.width), Math.round(r.height)],
          items: [...m.querySelectorAll('[role^="menuitem"], [role="separator"], .ssg-menu-section-label')].map((i) => ({
            role: i.getAttribute('role'),
            text: (i.textContent || '').trim(),
            disabled: i.getAttribute('aria-disabled') ?? (i.hasAttribute('disabled') ? 'attr' : null),
            keys: i.getAttribute('aria-keyshortcuts'),
            cls: i.getAttribute('class'),
          })),
        };
      });
      const tooltip = [...document.querySelectorAll('[role="tooltip"], .ssg-tooltip--visible')].map((t) => (t.textContent || '').trim());
      const rows = app.rows();
      const json = JSON.stringify(rows);
      let h = 2166136261;
      for (let i = 0; i < json.length; i += 1) {
        h ^= json.charCodeAt(i);
        h = Math.imul(h, 16777619) >>> 0;
      }
      const changes = grid?.getChanges();
      let html = document.body.innerHTML;
      return {
        log: window.__log.slice(logSeen),
        logLen: window.__log.length,
        ctx: window.__ctx.slice(ctxSeen),
        ctxLen: window.__ctx.length,
        active: desc(a),
        menus,
        tooltip,
        rowsLen: rows.length,
        rowsHash: h,
        activeCell: grid?.getActiveCell(),
        selection: grid?.getSelection(),
        state: grid?.getState(),
        changes: changes ? { rowCount: changes.rowCount, cellCount: changes.cellCount } : null,
        canUndo: grid?.canUndo(),
        canRedo: grid?.canRedo(),
        dialogOpen: document.querySelector('dialog')?.open ?? null,
        html,
      };
    }, { logSeen, ctxSeen });
    logSeen = snap.logLen;
    ctxSeen = snap.ctxLen;
    let clipboard = null;
    try {
      clipboard = await page.evaluate(() => navigator.clipboard.readText());
    } catch (e) {
      clipboard = 'ERR ' + e.message;
    }
    const html = snap.html;
    delete snap.html;
    delete snap.logLen;
    delete snap.ctxLen;
    snap.clipboard = clipboard;
    const idx = String(steps.length).padStart(2, '0');
    fs.writeFileSync(path.join(outDir, `${idx}-${name}.html`), normalizeHtml(html));
    await page.screenshot({ path: path.join(outDir, `${idx}-${name}.png`) });
    steps.push({ name, ...snap });
    process.stdout.write(`${idx} ${name}\n`);
  }

  function normalizeHtml(html) {
    const ids = new Map();
    return html
      .replace(/(?:_r_|«r|:r)[0-9a-z]+(?:_|»|:)/g, (m) => {
        if (!ids.has(m)) ids.set(m, `ID${ids.size}`);
        return ids.get(m);
      })
      .replace(/></g, '>\n<');
  }

  const run = async (name, fn) => {
    try {
      await fn();
    } catch (e) {
      steps.push({ name: name + ':ERROR', error: e.message });
      process.stdout.write(`ERR ${name}: ${e.message}\n`);
    }
    await capture(name);
  };

  await capture('load');
  await run('click-r3-applicant', () => click(3, 'applicant'));
  await run('drag-range-r2-r4', () => drag([2, 'applicant'], [4, 'category']));
  await run('rclick-inside-range', () => rclick(3, 'dept'));
  await run('menu-arrowdown-x2', async () => {
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('ArrowDown');
  });
  await run('menu-end', () => page.keyboard.press('End'));
  await run('menu-home', () => page.keyboard.press('Home'));
  await run('menu-arrowup', () => page.keyboard.press('ArrowUp'));
  await run('menu-letter-a', () => page.keyboard.press('a'));
  await run('menu-escape', () => page.keyboard.press('Escape'));
  await run('rclick-outside-range-r8-amount', () => rclick(8, 'amount'));
  await run('menu-click-copy-value', () => menuItem('値をコピー'));
  await run('rclick-rowheader-r5', async () => {
    const h = await rowHeader(5);
    await page.mouse.click(h.x, h.y, { button: 'right' });
  });
  await run('menu-click-duplicate', () => menuItem('行を複製'));
  await run('ctrl-z-duplicate', () => page.keyboard.press('Control+z'));
  await run('click-r6-category', () => click(6, 'category'));
  await run('shift-f10', () => page.keyboard.press('Shift+F10'));
  await run('shiftf10-arrowdown-x2', async () => {
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('ArrowDown');
  });
  await run('shiftf10-enter', () => page.keyboard.press('Enter'));
  await run('contextmenu-key', () => page.keyboard.press('ContextMenu'));
  await run('contextmenu-key-tab', () => page.keyboard.press('Tab'));
  await run('focus-grid-again', () => click(6, 'category'));
  await run('rclick-memo-fallthrough', () => rclick(2, 'memo'));
  await run('escape-native', () => page.keyboard.press('Escape'));
  await run('edit-r10-applicant', async () => {
    await click(10, 'applicant');
    await page.keyboard.type('山田 次郎');
    await page.keyboard.press('Enter');
  });
  await run('rclick-changed-cell', () => rclick(10, 'applicant'));
  await run('menu-revert-cell', () => menuItem('このセルの変更を取り消す'));
  await run('kbd-select-and-copy', async () => {
    await click(11, 'dept');
    await page.keyboard.press('Shift+ArrowDown');
    await page.keyboard.press('Shift+ArrowRight');
    await page.keyboard.press('Shift+ArrowRight');
    await page.keyboard.press('Control+c');
  });
  await run('escape-copy-range', () => page.keyboard.press('Escape'));
  await run('cut-r13-memo', async () => {
    await click(13, 'memo');
    await page.keyboard.press('Control+x');
  });
  await run('paste-r14-memo', async () => {
    await click(14, 'memo');
    await page.keyboard.press('Control+v');
  });
  await run('ctrl-z-cut-paste', () => page.keyboard.press('Control+z'));
  await run('delete-range', async () => {
    await click(15, 'applicant');
    await page.keyboard.press('Shift+ArrowDown');
    await page.keyboard.press('Shift+ArrowRight');
    await page.keyboard.press('Delete');
  });
  await run('paste-external-tsv', async () => {
    await page.evaluate(() => navigator.clipboard.writeText('外部 太郎\t総務部\n外部 花子\t経理部'));
    await click(11, 'applicant');
    await page.keyboard.press('Control+v');
  });
  await run('redo-check', async () => {
    await page.keyboard.press('Control+z');
    await page.keyboard.press('Control+y');
  });
  await run('edit-invalid-amount', async () => {
    await click(9, 'amount');
    await page.keyboard.press('Enter');
    await page.keyboard.press('Control+a');
    await page.keyboard.type('-5');
    await page.keyboard.press('Enter');
  });
  await run('rclick-many-changes', () => rclick(15, 'applicant'));
  await run('menu-escape-2', () => page.keyboard.press('Escape'));
  await run('hover-note', async () => {
    const c = await cell(5, 'amount');
    await page.mouse.move(c.x, c.y);
    await sleep(900);
  });
  await run('save', async () => {
    await page.mouse.move(5, 5);
    await page.click('[data-testid="save"]');
    await sleep(1200);
  });
  await run('row-selection', async () => {
    const a = await rowHeader(1);
    await page.mouse.click(a.x - 20, a.y);
    const b = await rowHeader(3);
    await page.mouse.click(b.x - 20, b.y);
  });
  await run('rclick-rowheader-selected', async () => {
    const h = await rowHeader(3);
    await page.mouse.click(h.x, h.y, { button: 'right' });
  });
  await run('menu-escape-3', () => page.keyboard.press('Escape'));
  await run('export', () => page.click('[data-testid="export"]'));
  await run('dialog-open', async () => {
    await page.click('[data-testid="open-dialog"]');
    await sleep(300);
  });
  await run('dialog-rclick', async () => {
    const c = await cell(2, 'item', 'dialog');
    await page.mouse.click(c.x, c.y, { button: 'right' });
  });
  await run('dialog-menu-escape', () => page.keyboard.press('Escape'));
  await run('dialog-shift-f10', async () => {
    const c = await cell(3, 'qty', 'dialog');
    await page.mouse.click(c.x, c.y);
    await page.keyboard.press('Shift+F10');
  });
  await run('dialog-menu-enter', async () => {
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('Enter');
  });
  await run('dialog-ctrl-z', () => page.keyboard.press('Control+z'));
  await run('dialog-escape', () => page.keyboard.press('Escape'));
  await run('dialog-close', async () => {
    if (await page.evaluate(() => document.querySelector('dialog').open)) await page.click('[data-testid="close-dialog"]');
  });
  await run('editing-then-rclick-other', async () => {
    const c = await cell(7, 'applicant');
    await page.mouse.dblclick(c.x, c.y);
    await page.keyboard.type('編集中');
    await rclick(8, 'dept');
  });
  await run('menu-escape-4', () => page.keyboard.press('Escape'));
  await run('rclick-then-scroll', async () => {
    await rclick(4, 'dept');
    await page.mouse.move(600, 400);
    await page.mouse.wheel(0, 300);
    await sleep(300);
  });
  await run('scroll-back', async () => {
    await page.mouse.wheel(0, -2000);
    await sleep(300);
  });
  await run('rclick-then-outside-click', async () => {
    await rclick(3, 'dept');
    await page.mouse.click(700, 20);
  });
  await run('shift-f2-no-notes', async () => {
    await click(2, 'applicant');
    await page.keyboard.press('Shift+F2');
    await sleep(200);
  });
  await run('after-shift-f2-type', async () => {
    await page.keyboard.press('Escape');
    await page.keyboard.type('x');
    await page.keyboard.press('Escape');
  });
  await run('alt-down-column-menu', async () => {
    await click(3, 'amount');
    await page.keyboard.press('Alt+ArrowDown');
  });
  await run('column-menu-sort-desc', () => menuItem('降順'));
  const keyAt = (i) => page.evaluate((i) => window.__app.grid().getRowKey(i), i);
  await run('rclick-after-sort', async () => rclick(await keyAt(2), 'amount'));
  await run('menu-delete-row-after-sort', () => menuItem('この行を削除'));
  await run('ctrl-z-delete', () => page.keyboard.press('Control+z'));
  await run('rclick-rowheader-after-sort', async () => {
    const h = await rowHeader(await keyAt(4));
    await page.mouse.click(h.x, h.y, { button: 'right' });
  });
  await run('menu-duplicate-after-sort', () => menuItem('行を複製'));
  await run('column-menu-filter', async () => {
    await click(await keyAt(5), 'dept');
    await page.keyboard.press('Alt+ArrowDown');
    await sleep(150);
    await menuItem('フィルター');
    await sleep(600);
  });
  await run('filter-escape', () => page.keyboard.press('Escape'));
  await run('column-menu-toolpanel', async () => {
    await page.keyboard.press('Alt+ArrowDown');
    await sleep(150);
    await menuItem('列の表示');
    await sleep(600);
  });
  await run('toolpanel-escape', () => page.keyboard.press('Escape'));

  fs.writeFileSync(path.join(outDir, 'steps.json'), JSON.stringify({ steps, console: consoleMsgs }, null, 1));
  console.log('console messages:', consoleMsgs.length);
  for (const m of consoleMsgs.slice(0, 30)) console.log(' ', m.type, m.text.slice(0, 200));
  await browser.close();
})();
