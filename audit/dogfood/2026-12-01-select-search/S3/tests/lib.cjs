const { chromium } = require('playwright');
const path = require('path');
const BASE = process.env.BASE || 'http://localhost:3613';
const SHOTS = path.join(__dirname, '..', 'shots');

async function launch(opts = {}) {
  const browser = await chromium.launch();
  const context = await browser.newContext({
    viewport: opts.viewport || { width: 1400, height: 900 },
    deviceScaleFactor: 1,
    colorScheme: opts.colorScheme || 'light',
    ...(opts.context || {}),
  });
  await context.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: BASE });
  const page = await context.newPage();
  const logs = [];
  page.on('console', (m) => logs.push({ type: m.type(), text: m.text() }));
  page.on('pageerror', (e) => logs.push({ type: 'pageerror', text: String(e && e.stack || e) }));
  return { browser, context, page, logs };
}

async function cellBox(page, rowKey, colKey) {
  // データセル: data-row-key と列のキーで探す
  const loc = page.locator(`.ssg-body-cell[data-row-key="${rowKey}"][data-col-key="${colKey}"]`).first();
  return loc;
}

function shot(name) { return path.join(SHOTS, name); }

module.exports = { launch, BASE, shot, cellBox };

const cellOf = (page, r, c) => page.locator(`.ssg-body-row[data-row-key="${r}"] [data-ssg-col-key="${c}"]`).first();
async function rowOf(page, id) {
  return page.evaluate((id) => {
    const ch = window.__s3rowsChanges;
    if (!ch || !ch.length) return null;
    const r = ch[ch.length - 1].find((x) => x.id === id);
    return r ? { ...r } : null;
  }, id);
}
async function changeCount(page) {
  return page.evaluate(() => (window.__s3rowsChanges || []).length);
}
async function probe(page) {
  return page.evaluate(() => JSON.parse(JSON.stringify(globalThis.__s3probe || {})));
}
async function popoverInfo(page) {
  return page.evaluate(() => {
    const pop = document.querySelector('.ssg-select-editor-popover');
    const input = document.querySelector('.ssg-cell-editor input');
    const opts = pop ? [...pop.querySelectorAll('[role=option]')].map((o) => ({ text: o.textContent, hl: o.classList.contains('ssg-select-editor-option--highlighted'), id: o.id, pos: o.getAttribute('aria-posinset'), size: o.getAttribute('aria-setsize') })) : [];
    const status = pop ? [...pop.querySelectorAll('[role=status],[role=alert]')].map((s) => ({ role: s.getAttribute('role'), text: s.textContent })) : [];
    return {
      open: !!pop,
      inputValue: input ? input.value : null,
      activedesc: input ? input.getAttribute('aria-activedescendant') : null,
      expanded: input ? input.getAttribute('aria-expanded') : null,
      options: opts.slice(0, 10),
      optionCount: opts.length,
      status,
      rect: pop ? pop.getBoundingClientRect().toJSON() : null,
    };
  });
}
module.exports.cellOf = cellOf;
module.exports.rowOf = rowOf;
module.exports.changeCount = changeCount;
module.exports.probe = probe;
module.exports.popoverInfo = popoverInfo;
