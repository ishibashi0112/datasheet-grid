// ガイドの流れの差分の表示 + 範囲の飾り(受注明細)その 1
const { chromium } = require('playwright');
const path = require('path');
const { sleep, attachLogs, cellBox, clickCell, dblCell, snapshot, cellText, takeLog, writeJson } = require('./lib.cjs');
const out = path.join(__dirname, '..', 'out', 'diff-guide1');
const H = 'orders';

const rowOrder = (page) =>
  page.evaluate(() =>
    [...document.querySelectorAll('[data-pane="center"].ssg-body-row')]
      .map((r) => ({ key: r.getAttribute('data-row-key'), top: r.getBoundingClientRect().top, cls: r.className, idx: r.getAttribute('aria-rowindex') }))
      .sort((a, b) => a.top - b.top),
  );
const headerOf = (page, key) =>
  page.evaluate((k) => {
    const row = [...document.querySelectorAll('[data-pane="left"].ssg-body-row')].find((r) => r.getAttribute('data-row-key') === k);
    const h = row?.querySelector('.ssg-row-header-cell');
    return h ? { text: h.textContent, cls: h.className, aria: h.getAttribute('aria-label'), desc: h.getAttribute('aria-description') } : null;
  }, key);
const decoRects = (page) =>
  page.evaluate(() =>
    [...document.querySelectorAll('.ssg-range-decoration')].map((d) => {
      const r = d.getBoundingClientRect();
      const label = d.querySelector('.ssg-range-decoration-label');
      const lr = label?.getBoundingClientRect();
      return {
        id: d.getAttribute('data-ssg-range-decoration'),
        cls: d.className,
        rect: [Math.round(r.left), Math.round(r.top), Math.round(r.right), Math.round(r.bottom)],
        label: label ? { text: label.textContent, rect: [Math.round(lr.left), Math.round(lr.top), Math.round(lr.right), Math.round(lr.bottom)] } : null,
        pane: d.closest('[data-pane]')?.getAttribute('data-pane') ?? d.parentElement?.className,
      };
    }),
  );
const cellRect = (page, rk, ck) =>
  page.evaluate(
    ([rk, ck]) => {
      for (const row of document.querySelectorAll('.ssg-body-row')) {
        if (row.getAttribute('data-row-key') !== rk) continue;
        const c = row.querySelector(`[data-ssg-col-key="${ck}"]`);
        if (c) {
          const r = c.getBoundingClientRect();
          return [Math.round(r.left), Math.round(r.top), Math.round(r.right), Math.round(r.bottom)];
        }
      }
      return null;
    },
    [rk, ck],
  );

(async () => {
  const browser = await chromium.launch();
  const context = await browser.newContext({ viewport: { width: 1400, height: 800 }, reducedMotion: 'reduce' });
  await context.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: 'http://localhost:5676' });
  const page = await context.newPage();
  const logs = [];
  attachLogs(page, logs);
  const r = {};
  const step = async (name, fn) => {
    try {
      r[name] = await fn();
    } catch (e) {
      r[name] = { error: String(e.message) };
      console.log('FAIL', name, e.message);
    }
  };
  await page.goto('http://localhost:5676/?view=orders&diff=1&deco=1');
  await page.waitForSelector('.ssg-body-row');
  await sleep(500);
  await page.click('[data-testid="import"]');
  await sleep(800);
  await page.screenshot({ path: path.join(out, '01-import.png') });

  await step('g02-removed-position', async () => {
    const order = (await rowOrder(page)).slice(0, 12);
    return { order, h6: await headerOf(page, 'J-00006'), h7: await headerOf(page, 'J-00007'), h1: await headerOf(page, 'J-00001'), i9: await headerOf(page, 'I-0009') };
  });
  await step('g03-deco', async () => {
    const decos = await decoRects(page);
    const cells = {};
    for (const [rk, ck] of [['J-00007', 'qty'], ['J-00008', 'price'], ['J-00006', 'qty'], ['J-00011', 'id'], ['J-00012', 'customer'], ['J-00013', 'note'], ['J-00013', 'status'], ['J-00015', 'customer'], ['J-00016', 'product']]) cells[`${rk}:${ck}`] = await cellRect(page, rk, ck);
    return { decos, cells };
  });
  await step('g04-arrow-skips-removed', async () => {
    await clickCell(page, 'J-00005', 'qty', H);
    await page.keyboard.press('ArrowDown');
    await sleep(100);
    const a1 = await page.evaluate(() => window.__rd6.handles.orders.current.getActiveCell());
    await page.keyboard.press('ArrowUp');
    await sleep(100);
    const a2 = await page.evaluate(() => window.__rd6.handles.orders.current.getActiveCell());
    const bar = await page.locator('.ssg-bar--bottom').innerText();
    return { a1, a2, bar };
  });
  await step('g05-nav', async () => {
    await clickCell(page, 'J-00001', 'date', H);
    const seq = [];
    for (let i = 0; i < 6; i += 1) {
      await page.locator('.ssg-bar-diff-nav-btn').nth(1).click();
      await sleep(250);
      seq.push(
        await page.evaluate(() => {
          const h = window.__rd6.handles.orders.current;
          const target = [...document.querySelectorAll('.ssg-body-row--change-target')].map((r) => r.getAttribute('data-row-key'));
          const ac = h.getActiveCell();
          const ae = document.activeElement;
          return { ac, target: [...new Set(target)], bar: document.querySelector('.ssg-bar--bottom').innerText.split('\n').slice(-5).join(' | '), focus: ae?.className?.slice(0, 60) };
        }),
      );
    }
    await page.screenshot({ path: path.join(out, '02-nav.png') });
    const navLabels = await page.locator('.ssg-bar-diff-nav-btn').evaluateAll((els) => els.map((e) => ({ label: e.getAttribute('aria-label'), title: e.getAttribute('title') ?? e.getAttribute('data-ssg-tooltip'), disabled: e.disabled, tabindex: e.getAttribute('tabindex') })));
    return { seq, navLabels };
  });
  await step('g06-ctrl-d-across-removed', async () => {
    await clickCell(page, 'J-00005', 'note', H);
    await clickCell(page, 'J-00007', 'note', H, { modifiers: ['Shift'] });
    const sel = await page.evaluate(() => window.__rd6.handles.orders.current.getSelection());
    await dblCell(page, 'J-00005', 'note', H);
    await page.keyboard.type('上から');
    await page.keyboard.press('Enter');
    await clickCell(page, 'J-00005', 'note', H);
    await clickCell(page, 'J-00007', 'note', H, { modifiers: ['Shift'] });
    await page.keyboard.press('Control+d');
    await sleep(300);
    return { sel, j5: await cellText(page, 'J-00005', 'note'), j6: await cellText(page, 'J-00006', 'note'), j7: await cellText(page, 'J-00007', 'note'), log: await takeLog(page), changes: (await snapshot(page, H)).changes.rows.filter((x) => ['J-00005', 'J-00006', 'J-00007'].includes(x.rowKey)).map((x) => [x.rowKey, x.columnKeys]) };
  });
  await step('g07-fill-across-removed', async () => {
    await page.keyboard.press('Control+z');
    await page.keyboard.press('Control+z');
    await sleep(200);
    await clickCell(page, 'J-00004', 'price', H);
    await clickCell(page, 'J-00005', 'price', H, { modifiers: ['Shift'] });
    const handle = await page.locator('.ssg-fill-handle').first().boundingBox();
    const target = await cellBox(page, 'J-00009', 'price', H);
    await page.mouse.move(handle.x + handle.width / 2, handle.y + handle.height / 2);
    await page.mouse.down();
    await page.mouse.move(target.x, target.y - 4, { steps: 10 });
    await page.mouse.move(target.x, target.y, { steps: 2 });
    await sleep(150);
    await page.screenshot({ path: path.join(out, '03-fill-drag.png') });
    await page.mouse.up();
    await sleep(300);
    const texts = {};
    for (const k of ['J-00004', 'J-00005', 'J-00006', 'J-00007', 'J-00008', 'J-00009']) texts[k] = await cellText(page, k, 'price');
    await page.screenshot({ path: path.join(out, '04-fill-done.png') });
    return { texts, log: await takeLog(page) };
  });
  await step('g08-copy-across-removed', async () => {
    await page.keyboard.press('Escape');
    await clickCell(page, 'J-00005', 'date', H);
    await clickCell(page, 'J-00007', 'product', H, { modifiers: ['Shift'] });
    await page.keyboard.press('Control+c');
    await sleep(300);
    const clip = await page.evaluate(async () => {
      const items = await navigator.clipboard.read();
      const o = {};
      for (const it of items) for (const t of it.types) o[t] = await (await it.getType(t)).text();
      return o;
    });
    const csv = await page.evaluate(() => window.__rd6.handles.orders.current.exportCsv().split('\n').filter((l) => /J-0000[5-7]/.test(l)));
    const exp = await page.evaluate(() => {
      const d = window.__rd6.handles.orders.current.getExportData();
      return { rows: d.rows?.length ?? null, keys: Object.keys(d) };
    });
    return { clip: clip['text/plain'], htmlRows: (clip['text/html'] || '').split('<tr').length - 1, csv, exp };
  });
  await step('g09-total', async () => {
    const totals = await page.evaluate(() => {
      const t = [...document.querySelectorAll('[role="row"]')].filter((r) => r.textContent.includes('合計')).map((r) => r.innerText.replace(/\n/g, ' | '));
      const rows = window.__rd6.handles.ordersApp.rows;
      const qty = rows.reduce((s, x) => s + (x.qty ?? 0), 0);
      const amount = rows.reduce((s, x) => s + (x.qty ?? 0) * (x.price ?? 0), 0);
      return { t, qty, amount, len: rows.length };
    });
    return totals;
  });
  r.console = logs;
  writeJson(path.join(out, 'results.json'), r);
  await browser.close();
})();