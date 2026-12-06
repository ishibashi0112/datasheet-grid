// 同じ操作を 1 つの版に対して行い、各段の見た目・DOM・通知・状態を控える
// 使い方: node run.cjs <port> <outdir> [scene,...]
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');

const port = process.argv[2];
const out = process.argv[3];
const onlyScenes = process.argv[4] ? process.argv[4].split(',') : null;
const reduced = process.env.MOTION !== 'on';
const base = process.env.BASE_URL || `http://127.0.0.1:${port}`;
fs.mkdirSync(out, { recursive: true });

const norm = (s) => s.replace(/(_r_[0-9a-z]+_|«r[0-9a-z]+»|:r[0-9a-z]+:)/g, 'ID');

async function open(browser, scene) {
  const ctx = await browser.newContext({
    viewport: { width: 1400, height: 1150 },
    deviceScaleFactor: 1,
    reducedMotion: reduced ? 'reduce' : 'no-preference',
    locale: 'ja-JP',
    timezoneId: 'Asia/Tokyo',
  });
  await ctx.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: base });
  const page = await ctx.newPage();
  const consoleLogs = [];
  page.on('console', (m) => {
    const t = m.text();
    if (t.includes('[vite]') || t.includes('React DevTools')) return;
    consoleLogs.push(`[${m.type()}] ${t}`);
  });
  page.on('pageerror', (e) => consoleLogs.push(`[pageerror] ${e.message}`));
  await page.goto(`${base}/?scene=${scene === 'nav' ? 'main' : scene}`);
  return { ctx, page, consoleLogs };
}

function makeRecorder(page, scene, consoleLogs) {
  let n = 0;
  const steps = [];
  const cp = async (name, extra = {}) => {
    await page.waitForTimeout(Number(process.env.SETTLE || 300));
    n++;
    const id = `${scene}-${String(n).padStart(2, '0')}-${name}`;
    await page.screenshot({ path: path.join(out, `${id}.png`) });
    const data = await page.evaluate((isMain) => {
      const g = window.__grid;
      const call = (fn) => {
        try {
          return fn();
        } catch (e) {
          return `ERR ${e.message}`;
        }
      };
      const portals = [...document.body.children].filter((e) => e.id !== 'root' && e.tagName !== 'SCRIPT').map((e) => e.outerHTML);
      const log = window.__log.splice(0);
      const ae = document.activeElement;
      return {
        dom: document.getElementById('root').outerHTML,
        portals,
        log,
        state: g ? call(() => g.getState()) : null,
        active: g ? call(() => g.getActiveCell()) : null,
        selection: g ? call(() => g.getSelection()) : null,
        pageInfo: g && g.getPageInfo ? call(() => g.getPageInfo()) : null,
        rowCounts: g && g.getRowCounts ? call(() => g.getRowCounts()) : null,
        changes: isMain && g ? call(() => {
          const c = g.getChanges();
          return { rowCount: c.rowCount, cellCount: c.cellCount, addedCount: c.addedCount, removedCount: c.removedCount, rows: c.rows.map((r) => ({ rowKey: r.rowKey, columnKeys: r.columnKeys })) };
        }) : null,
        undo: g ? call(() => ({ canUndo: g.canUndo(), canRedo: g.canRedo() })) : null,
        focus: ae ? `${ae.tagName}.${ae.className}[${ae.getAttribute('aria-label') ?? ''}]` : null,
        output: document.getElementById('output')?.textContent ?? null,
        status: document.getElementById('status')?.textContent ?? null,
      };
    }, scene === 'main' || scene === 'nav');
    data.dom = norm(data.dom);
    data.portals = data.portals.map(norm);
    data.console = consoleLogs.splice(0);
    Object.assign(data, extra);
    fs.writeFileSync(path.join(out, `${id}.json`), JSON.stringify(data, null, 1));
    steps.push(id);
    return data;
  };
  return { cp, steps };
}

async function box(page, rowKey, colKey) {
  const loc = page.locator(`.ssg-body-row[data-row-key="${rowKey}"] [data-ssg-col-key="${colKey}"]`).first();
  return loc.boundingBox({ timeout: 3000 });
}
async function nthKey(page, n) {
  return page.evaluate((n) => [...document.querySelectorAll('[data-pane="center"].ssg-body-row[data-row-key]')].sort((a, b) => a.getBoundingClientRect().top - b.getBoundingClientRect().top).filter((e) => !e.hasAttribute('data-ssg-new-row'))[n]?.getAttribute('data-row-key'), n);
}
async function clickCell(page, rowKey, colKey, { dx = 0.5, dy = 0.5, clickCount = 1, modifiers = [] } = {}) {
  const b = await box(page, rowKey, colKey);
  if (!b) throw new Error(`cell ${rowKey}/${colKey} not found`);
  for (const m of modifiers) await page.keyboard.down(m);
  await page.mouse.click(b.x + b.width * dx, b.y + b.height * dy, { clickCount });
  for (const m of modifiers.reverse()) await page.keyboard.up(m);
}
async function press(page, keys, delay = 60) {
  for (const k of keys) {
    await page.keyboard.press(k);
    await page.waitForTimeout(delay);
  }
}
async function readClipboard(page) {
  return page.evaluate(async () => {
    const out = { text: null, html: null };
    try {
      out.text = await navigator.clipboard.readText();
    } catch (e) {
      out.text = `ERR ${e.message}`;
    }
    try {
      const items = await navigator.clipboard.read();
      for (const item of items) {
        if (item.types.includes('text/html')) out.html = await (await item.getType('text/html')).text();
      }
    } catch (e) {
      out.html = `ERR ${e.message}`;
    }
    return out;
  });
}
async function headerMenu(page, colKey, itemName) {
  const h = page.locator(`[role="columnheader"][data-ssg-col-key="${colKey}"]`).first();
  await h.hover();
  await page.waitForTimeout(150);
  await h.locator('button[aria-haspopup="menu"]').click();
  await page.waitForTimeout(250);
  await page.getByRole('menuitemradio', { name: itemName }).or(page.getByRole('menuitem', { name: itemName })).first().click();
}
async function step(rec, name, fn) {
  let error = null;
  try {
    await fn();
  } catch (e) {
    error = String(e.message).split('\n')[0];
  }
  return rec.cp(name, { error });
}

const scenarios = {
  async main(page, rec) {
    await page.waitForTimeout(120);
    await rec.cp('loading');
    await page.waitForFunction(() => !document.querySelector('.ssg-root--loading') && document.querySelectorAll('[data-pane="center"].ssg-body-row[data-row-key]').length > 0);
    await rec.cp('loaded');
    await step(rec, 'click-name', () => clickCell(page, 'it-2', 'name'));
    await step(rec, 'type-commit', async () => {
      await press(page, ['F2', 'Control+a']);
      await page.keyboard.type('強化ボルト 99号');
      await press(page, ['Enter']);
    });
    await step(rec, 'arrows-shift', () => press(page, ['ArrowRight', 'ArrowRight', 'ArrowDown', 'Shift+ArrowDown', 'Shift+ArrowDown', 'Shift+ArrowRight']));
    let clip;
    await step(rec, 'copy', async () => {
      await press(page, ['Control+c']);
      await page.waitForTimeout(200);
      clip = await readClipboard(page);
    });
    fs.writeFileSync(path.join(out, 'main-clip-1.json'), JSON.stringify(clip, null, 1));
    await step(rec, 'paste', async () => {
      await clickCell(page, 'it-10', 'qty');
      await press(page, ['Control+v']);
    });
    await step(rec, 'delete-range', async () => {
      await clickCell(page, 'it-12', 'supplier');
      await clickCell(page, 'it-13', 'memo', { modifiers: ['Shift'] });
      await press(page, ['Delete']);
    });
    await step(rec, 'undo-redo', () => press(page, ['Control+z', 'Control+z', 'Control+y']));
    await step(rec, 'checkbox-space', async () => {
      await clickCell(page, 'it-3', 'active', { dx: 0.15 });
      await press(page, ['Space']);
    });
    await step(rec, 'select-search', async () => {
      await clickCell(page, 'it-4', 'category');
      await page.keyboard.type('べあ');
      await page.waitForTimeout(300);
      await rec.cp('select-search-open');
      await press(page, ['Enter']);
    });
    await step(rec, 'multi-select', async () => {
      await clickCell(page, 'it-5', 'tags');
      await press(page, ['Enter']);
      await page.waitForTimeout(200);
      await press(page, ['ArrowDown', 'Space', 'ArrowDown', 'ArrowDown', 'Space']);
      await rec.cp('multi-select-open');
      await press(page, ['Enter']);
    });
    await step(rec, 'time-edit', async () => {
      await clickCell(page, 'it-6', 'receivedAt');
      await page.keyboard.type('930');
      await press(page, ['Enter']);
    });
    await step(rec, 'number-invalid', async () => {
      await clickCell(page, 'it-7', 'qty');
      await page.keyboard.type('-5');
      await press(page, ['Enter']);
    });
    await step(rec, 'date-edit', async () => {
      await clickCell(page, 'it-8', 'arrival');
      await press(page, ['F2']);
      await page.waitForTimeout(150);
      await page.keyboard.type('12012026');
      await press(page, ['Enter']);
    });
    await step(rec, 'fill-handle', async () => {
      await clickCell(page, 'it-9', 'price');
      await page.waitForTimeout(150);
      const b = await box(page, 'it-9', 'price');
      const hx = b.x + b.width - 1;
      const hy = b.y + b.height - 1;
      await page.mouse.move(hx, hy);
      await page.mouse.down();
      await page.mouse.move(hx, hy + 40, { steps: 4 });
      await page.mouse.move(hx, hy + 110, { steps: 6 });
      await page.waitForTimeout(150);
      await rec.cp('fill-dragging');
      await page.mouse.up();
    });
    await step(rec, 'ctrl-d', async () => {
      await clickCell(page, 'it-14', 'supplier');
      await clickCell(page, 'it-16', 'supplier', { modifiers: ['Shift'] });
      await press(page, ['Control+d']);
    });
    let cutClip;
    await step(rec, 'cut-paste', async () => {
      await clickCell(page, 'it-17', 'name');
      await press(page, ['Control+x']);
      await page.waitForTimeout(150);
      cutClip = await readClipboard(page);
      await clickCell(page, 'it-19', 'name');
      await press(page, ['Control+v']);
    });
    fs.writeFileSync(path.join(out, 'main-clip-cut.json'), JSON.stringify(cutClip, null, 1));
    await step(rec, 'find-replace', async () => {
      await clickCell(page, 'it-1', 'name');
      await press(page, ['Control+h']);
      await page.waitForTimeout(200);
      await page.keyboard.type('ヒューズ');
      await page.waitForTimeout(400);
      await rec.cp('find-open');
      await page.getByRole('textbox', { name: '置換後の文字' }).click();
      await page.keyboard.type('フューズ');
      await page.getByRole('button', { name: 'すべて置換' }).click({ timeout: 5000 });
      await page.waitForTimeout(600);
      await rec.cp('replaced');
      await press(page, ['Escape']);
    });
    await step(rec, 'sort-desc', () => headerMenu(page, 'qty', /降順/));
    await step(rec, 'global-filter', async () => {
      await page.getByPlaceholder('グローバルフィルター').click();
      await page.keyboard.type('ベアリング');
      await page.waitForTimeout(600);
    });
    await step(rec, 'global-filter-clear', async () => {
      await page.getByPlaceholder('グローバルフィルター').fill('');
      await page.waitForTimeout(600);
    });
    await step(rec, 'page-2', () => page.getByRole('button', { name: 'ページ 2', exact: true }).click());
    await step(rec, 'page-size-20', () => page.locator('.ssg-pager-size-select').selectOption('20'));
    await step(rec, 'page-1', () => page.getByRole('button', { name: 'ページ 1', exact: true }).click());
    await step(rec, 'sort-clear', () => page.evaluate(() => window.__grid.applyState({ sort: [] })));
    await step(rec, 'row-select', async () => {
      const c1 = page.locator('.ssg-body-row[data-row-key="it-2"] .ssg-row-checkbox').first();
      const c2 = page.locator('.ssg-body-row[data-row-key="it-5"] .ssg-row-checkbox').first();
      await c1.click();
      await page.keyboard.down('Shift');
      await c2.click();
      await page.keyboard.up('Shift');
    });
    await step(rec, 'detail-open', () => page.locator('.ssg-body-row[data-row-key="it-1"] .ssg-detail-toggle').first().click());
    await step(rec, 'col-group-collapse', () => page.locator('[data-ssg-col-group="money"] button[aria-expanded]').first().click());
    await step(rec, 'col-group-open', () => page.locator('[data-ssg-col-group="money"] button[aria-expanded]').first().click());
    await step(rec, 'col-resize', async () => {
      const h = await page.locator('[role="columnheader"][data-ssg-col-key="name"]').first().boundingBox();
      await page.mouse.move(h.x + h.width - 2, h.y + h.height / 2);
      await page.mouse.down();
      await page.mouse.move(h.x + h.width + 40, h.y + h.height / 2, { steps: 5 });
      await page.mouse.up();
    });
    await step(rec, 'new-row', async () => {
      await page.evaluate(() => window.__grid.focusNewRow());
      await page.waitForTimeout(200);
      await press(page, ['F2']);
      await page.keyboard.type('新しい部品');
      await press(page, ['Tab']);
      await page.keyboard.type('ナット');
      await page.waitForTimeout(300);
      await press(page, ['Enter']);
    });
    await step(rec, 'save', async () => {
      await page.locator('#btn-save').click();
      await page.waitForTimeout(900);
    });
    await step(rec, 'get-state', () => page.locator('#btn-get-state').click());
    await step(rec, 'sort-asc-again', () => headerMenu(page, 'price', /昇順/));
    await step(rec, 'apply-state', () => page.locator('#btn-apply-state').click());
    await step(rec, 'csv', () => page.locator('#btn-csv').click());
    await step(rec, 'csv-page', () => page.locator('#btn-csv-page').click());
    await step(rec, 'export', () => page.locator('#btn-export').click());
    await step(rec, 'back-page-1', () => page.getByRole('button', { name: 'ページ 1', exact: true }).click());
    await step(rec, 'select-all-copy', async () => {
      await clickCell(page, await nthKey(page, 2), 'name');
      await press(page, ['Control+a', 'Control+c']);
      await page.waitForTimeout(200);
      fs.writeFileSync(path.join(out, 'main-clip-all.json'), JSON.stringify(await readClipboard(page), null, 1));
    });
    await step(rec, 'ctrl-end', () => press(page, ['Escape', 'Control+End']));
    await step(rec, 'pagedown', () => press(page, ['Control+Home', 'PageDown', 'PageDown']));
    const k4 = await nthKey(page, 3);
    await step(rec, 'hover', async () => {
      const b = await box(page, k4, 'price');
      if (b) await page.mouse.move(b.x + 10, b.y + 10);
    });
    await step(rec, 'context-menu', async () => {
      await clickCell(page, k4, 'price', { dx: 0.5 });
      const b = await box(page, k4, 'price');
      await page.mouse.click(b.x + 20, b.y + 10, { button: 'right' });
      await page.waitForTimeout(200);
    });
    await press(page, ['Escape']);
    await step(rec, 'scroll-down', async () => {
      await page.mouse.move(600, 500);
      await page.mouse.wheel(0, 600);
      await page.waitForTimeout(300);
    });
  },


  async nav(page, rec) {
    await page.waitForFunction(() => !document.querySelector('.ssg-root--loading') && document.querySelectorAll('[data-pane="center"].ssg-body-row[data-row-key]').length > 0);
    await rec.cp('loaded');
    // セルのいろいろな位置を押す(左上の隅・右下の隅・境目)
    const spots = [[0.02, 0.05], [0.98, 0.95], [0.5, 0.02], [0.5, 0.98], [0.01, 0.5]];
    for (const [i, [dx, dy]] of spots.entries()) {
      await step(rec, `click-spot-${i}`, async () => {
        const b = await box(page, 'it-6', 'price');
        const x = b.x + b.width * dx;
        const y = b.y + b.height * dy;
        const hit = await page.evaluate(([x, y]) => {
          const el = document.elementFromPoint(x, y);
          const cell = el?.closest('[data-ssg-col-key]');
          return `${cell?.closest('[data-row-key]')?.getAttribute('data-row-key')}/${cell?.getAttribute('data-ssg-col-key')}`;
        }, [x, y]);
        await page.mouse.click(x, y);
        await rec.cp(`hit-${i}`, { hit });
      });
    }
    await step(rec, 'drag-select', async () => {
      const a = await box(page, 'it-3', 'name');
      const b = await box(page, 'it-8', 'qty');
      await page.mouse.move(a.x + 20, a.y + 10);
      await page.mouse.down();
      await page.mouse.move(b.x + 20, b.y + 10, { steps: 8 });
      await page.waitForTimeout(100);
      await rec.cp('drag-select-moving');
      await page.mouse.up();
    });
    await step(rec, 'shift-click', () => clickCell(page, 'it-10', 'price', { modifiers: ['Shift'] }));
    await step(rec, 'shift-arrows-shrink', () => press(page, ['Shift+ArrowUp', 'Shift+ArrowUp', 'Shift+ArrowLeft']));
    await step(rec, 'ctrl-arrows', async () => {
      await clickCell(page, 'it-4', 'name');
      await press(page, ['Control+ArrowRight', 'Control+ArrowDown', 'Control+ArrowLeft', 'Control+ArrowUp']);
    });
    await step(rec, 'home-end', () => press(page, ['End', 'Home', 'Control+End', 'Control+Home']));
    await step(rec, 'tab-row', async () => {
      await clickCell(page, 'it-5', 'supplier');
      await press(page, ['Tab', 'Tab', 'Shift+Tab', 'Shift+Tab', 'Shift+Tab']);
    });
    await step(rec, 'into-pinned', async () => {
      await clickCell(page, 'it-5', 'name');
      await press(page, ['ArrowLeft', 'ArrowLeft', 'ArrowLeft', 'ArrowRight']);
    });
    await step(rec, 'row-header-click', async () => {
      // 行選択の表なので行番号の欄はチェックボックス。代わりに Shift+Space(excelShortcuts)
      await clickCell(page, 'it-7', 'qty');
      await press(page, ['Shift+Space']);
    });
    await step(rec, 'col-select', () => press(page, ['Control+Space']));
    await step(rec, 'header-click', async () => {
      const h = await page.locator('[role="columnheader"][data-ssg-col-key="tags"] .ssg-header-label').first().boundingBox();
      await page.mouse.click(h.x + 5, h.y + 5);
    });
    await step(rec, 'header-shift-arrow', () => press(page, ['Shift+ArrowRight', 'Shift+ArrowRight']));
    await step(rec, 'group-header-click', async () => {
      const h = await page.locator('[data-ssg-col-group="receive"] .ssg-col-group-title').first().boundingBox();
      await page.mouse.click(h.x + 5, h.y + 5);
    });
    await step(rec, 'ctrl-r', async () => {
      await clickCell(page, 'it-11', 'name');
      await clickCell(page, 'it-12', 'category', { modifiers: ['Shift'] });
      await press(page, ['Control+r']);
    });
    await step(rec, 'ctrl-semicolon', async () => {
      await clickCell(page, 'it-13', 'arrival');
      await press(page, ['Control+;']);
    });
    await step(rec, 'ctrl-enter-bulk', async () => {
      await clickCell(page, 'it-14', 'supplier');
      await clickCell(page, 'it-16', 'supplier', { modifiers: ['Shift'] });
      await press(page, ['F2', 'Control+a']);
      await page.keyboard.type('一括の仕入れ先');
      await press(page, ['Control+Enter']);
    });
    await step(rec, 'fill-dblclick', async () => {
      await clickCell(page, 'it-1', 'memo');
      const b = await box(page, 'it-1', 'memo');
      await page.mouse.dblclick(b.x + b.width - 1, b.y + b.height - 1);
    });
    await step(rec, 'paste-tsv', async () => {
      await page.evaluate(() => navigator.clipboard.writeText('A\t10\nB\t20\nC\tabc'));
      await clickCell(page, 'it-15', 'name');
      await press(page, ['Control+v']);
    });
    await step(rec, 'paste-fill-range', async () => {
      await page.evaluate(() => navigator.clipboard.writeText('同じ値'));
      await clickCell(page, 'it-2', 'memo');
      await clickCell(page, 'it-4', 'memo', { modifiers: ['Shift'] });
      await press(page, ['Control+v']);
    });
    await step(rec, 'dblclick-edit', async () => {
      await clickCell(page, 'it-9', 'name', { clickCount: 2 });
      await page.waitForTimeout(150);
      await press(page, ['End']);
      await page.keyboard.type('X');
      await press(page, ['Tab']);
    });
    await step(rec, 'escape-cancel', async () => {
      await clickCell(page, 'it-9', 'qty');
      await page.keyboard.type('77');
      await press(page, ['Escape']);
    });
    await step(rec, 'checkbox-click', () => clickCell(page, 'it-10', 'active', { dx: 0.5 }));
    await step(rec, 'select-mouse', async () => {
      await clickCell(page, 'it-11', 'category', { clickCount: 2 });
      await page.waitForTimeout(300);
      await rec.cp('select-open');
      await page.getByRole('option', { name: /歯車/ }).first().click();
    });
    await step(rec, 'scroll-wheel', async () => {
      await page.mouse.move(700, 600);
      await page.mouse.wheel(0, 250);
      await page.waitForTimeout(250);
      await page.mouse.wheel(300, 0);
      await page.waitForTimeout(250);
    });
    await step(rec, 'scrolled-click', async () => {
      const key = await nthKey(page, 5);
      await clickCell(page, key, 'memo');
      await press(page, ['ArrowDown', 'ArrowRight']);
    });
    await step(rec, 'column-menu-pin', async () => {
      await headerMenu(page, 'price', /列の固定/);
      await page.waitForTimeout(200);
      await rec.cp('pin-submenu');
      await page.getByRole('menuitemradio', { name: /右/ }).first().click();
    });
    await step(rec, 'column-drag', async () => {
      const h = page.locator('[role="columnheader"][data-ssg-col-key="tags"]').first();
      await h.hover();
      const g = await h.locator('.ssg-header-grip').boundingBox();
      const t = await page.locator('[role="columnheader"][data-ssg-col-key="name"]').first().boundingBox();
      await page.mouse.move(g.x + 4, g.y + 6);
      await page.mouse.down();
      await page.mouse.move(t.x + 20, t.y + 10, { steps: 8 });
      await page.waitForTimeout(150);
      await rec.cp('column-dragging');
      await page.mouse.up();
    });
    await step(rec, 'touch-like-dark', async () => {
      await page.emulateMedia({ colorScheme: 'dark' });
    });
  },

  async group(page, rec) {
    await page.waitForTimeout(500);
    await rec.cp('loaded');
    await step(rec, 'collapse-first', async () => {
      const t = page.locator('.ssg-group-toggle, [aria-label*="閉じる"]').first();
      await t.click();
    });
    await step(rec, 'click-leaf', async () => {
      const key = await page.evaluate(() => document.querySelector('[data-pane="center"].ssg-body-row[data-row-key^="it-"]')?.getAttribute('data-row-key'));
      await clickCell(page, key, 'name');
    });
    await step(rec, 'edit-leaf', async () => {
      await press(page, ['F2', 'Control+a']);
      await page.keyboard.type('グループの中の品');
      await press(page, ['Enter']);
    });
    await step(rec, 'range-copy', async () => {
      await press(page, ['Shift+ArrowDown', 'Shift+ArrowDown', 'Shift+ArrowDown', 'Shift+ArrowRight', 'Control+c']);
      await page.waitForTimeout(200);
      fs.writeFileSync(path.join(out, 'group-clip.json'), JSON.stringify(await readClipboard(page), null, 1));
    });
    await step(rec, 'fill-down', async () => {
      await press(page, ['Escape']);
    });
    await step(rec, 'collapse-all', () => page.evaluate(() => window.__grid.collapseAllGroups()));
    await step(rec, 'expand-all', () => page.evaluate(() => window.__grid.expandAllGroups()));
    await step(rec, 'csv', async () => {
      const csv = await page.evaluate(() => window.__grid.exportCsv({ includeGroupRows: true, includeTotalRow: true }));
      fs.writeFileSync(path.join(out, 'group.csv'), csv);
    });
    await step(rec, 'scroll', async () => {
      await page.mouse.move(600, 400);
      await page.mouse.wheel(0, 900);
    });
  },

  async label(page, rec) {
    await page.waitForTimeout(700);
    await rec.cp('loaded');
    await step(rec, 'scroll-sticky', async () => {
      await page.mouse.move(600, 400);
      await page.mouse.wheel(0, 700);
      await page.waitForTimeout(400);
    });
    await step(rec, 'click-memo', async () => {
      const key = await page.evaluate(() => [...document.querySelectorAll('[data-pane="center"].ssg-body-row[data-row-key^="it-"]')][5]?.getAttribute('data-row-key'));
      await clickCell(page, key, 'memo');
    });
    await step(rec, 'edit-memo', async () => {
      await press(page, ['F2']);
      await page.keyboard.type('長いメモを足しました。棚の位置を変えたので、次の棚卸しで確かめてください。');
      await press(page, ['Enter']);
      await page.waitForTimeout(300);
    });
    await step(rec, 'arrows', () => press(page, ['ArrowDown', 'ArrowDown', 'ArrowDown', 'ArrowDown', 'ArrowDown', 'ArrowDown', 'ArrowDown', 'ArrowDown']));
    await step(rec, 'sort-qty', () => headerMenu(page, 'qty', /降順/));
    await step(rec, 'csv', async () => {
      const csv = await page.evaluate(() => window.__grid.exportCsv({ includeLabelRows: true }));
      fs.writeFileSync(path.join(out, 'label.csv'), csv);
    });
    await step(rec, 'export', async () => {
      const d = await page.evaluate(() => JSON.stringify(window.__grid.getExportData({ includeLabelRows: true, rows: { start: 0, count: 20 } })));
      fs.writeFileSync(path.join(out, 'label-export.json'), d);
    });
  },

  async tree(page, rec) {
    await page.waitForTimeout(500);
    await rec.cp('loaded');
    await step(rec, 'toggle', () => page.locator('.ssg-tree-toggle').nth(1).click());
    await step(rec, 'click-qty', async () => clickCell(page, await nthKey(page, 4), 'qty'));
    await step(rec, 'edit-qty', async () => {
      await page.keyboard.type('7');
      await press(page, ['Enter']);
    });
    await step(rec, 'alt-shift', async () => {
      await clickCell(page, 'bom-1', 'name');
      await press(page, ['Alt+Shift+ArrowUp']);
    });
    await step(rec, 'expand-all', () => page.evaluate(() => window.__grid.expandAllTreeRows()));
    await step(rec, 'filter', async () => {
      await page.getByPlaceholder('グローバルフィルター').click();
      await page.keyboard.type('電源');
      await page.waitForTimeout(600);
    });
    await step(rec, 'copy', async () => {
      await clickCell(page, 'bom-1', 'name');
      await press(page, ['Shift+ArrowDown', 'Shift+ArrowDown', 'Shift+ArrowRight', 'Control+c']);
      await page.waitForTimeout(200);
      fs.writeFileSync(path.join(out, 'tree-clip.json'), JSON.stringify(await readClipboard(page), null, 1));
    });
    await step(rec, 'export', async () => {
      const d = await page.evaluate(() => JSON.stringify(window.__grid.getExportData({ treeLevels: true })));
      fs.writeFileSync(path.join(out, 'tree-export.json'), d);
    });
  },

  async ssrm(page, rec) {
    await page.waitForTimeout(900);
    await rec.cp('loaded');
    await step(rec, 'edit', async () => {
      await clickCell(page, 'it-2', 'name');
      await press(page, ['F2', 'Control+a']);
      await page.keyboard.type('サーバーの品');
      await press(page, ['Enter']);
      await page.waitForTimeout(900);
    });
    for (let i = 0; i < 4; i++) {
      await step(rec, `edit-more-${i}`, async () => {
        await page.keyboard.type(`${i}`);
        await press(page, ['Enter']);
        await page.waitForTimeout(900);
      });
    }
    await step(rec, 'scroll', async () => {
      await page.mouse.move(600, 400);
      await page.mouse.wheel(0, 3000);
      await page.waitForTimeout(1200);
    });
    await step(rec, 'sort', async () => {
      await headerMenu(page, 'price', /昇順/);
      await page.waitForTimeout(1200);
    });
  },

  async drag(page, rec) {
    await page.waitForTimeout(500);
    await rec.cp('loaded');
    await step(rec, 'drag', async () => {
      const h = await page.locator('.ssg-body-row[data-row-key="it-1"] .ssg-row-drag-handle').first().boundingBox();
      await page.mouse.move(h.x + h.width / 2, h.y + h.height / 2);
      await page.mouse.down();
      await page.mouse.move(h.x + h.width / 2, h.y + 60, { steps: 5 });
      await page.mouse.move(h.x + h.width / 2, h.y + 130, { steps: 5 });
      await page.waitForTimeout(150);
      await rec.cp('dragging');
      await page.mouse.up();
      await page.waitForTimeout(500);
    });
    await step(rec, 'move-row-api', () => page.evaluate(() => window.__grid.moveRow('it-10', 0)));
    await step(rec, 'undo', async () => {
      await clickCell(page, 'it-3', 'name');
      await press(page, ['Control+z']);
    });
  },
};

(async () => {
  const browser = await chromium.launch();
  const summary = {};
  for (const [scene, fn] of Object.entries(scenarios)) {
    if (onlyScenes && !onlyScenes.includes(scene)) continue;
    const { ctx, page, consoleLogs } = await open(browser, scene);
    const rec = makeRecorder(page, scene, consoleLogs);
    let error = null;
    try {
      await fn(page, rec);
    } catch (e) {
      error = e.message;
    }
    summary[scene] = { steps: rec.steps, error, console: consoleLogs.splice(0) };
    await ctx.close();
  }
  fs.writeFileSync(path.join(out, 'summary.json'), JSON.stringify(summary, null, 1));
  await browser.close();
  console.log(JSON.stringify(Object.fromEntries(Object.entries(summary).map(([k, v]) => [k, { steps: v.steps.length, error: v.error }]))));
})();
