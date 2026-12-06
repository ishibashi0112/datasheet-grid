// ページ送りの点検の部品
const L = require('./lib.cjs');

async function pageInfo(page, grid = 'orders') {
  return page.evaluate((g) => window.__h[g].getPageInfo(), grid);
}

// 中央のペインの見えている行: [data-row-index, aria-rowindex, 行番号, 最初のセルの文字]
async function visibleRows(page, n = 3) {
  return page.evaluate((n) => {
    const center = [...document.querySelectorAll('[data-pane="center"].ssg-body-row')]
      .filter((r) => r.getBoundingClientRect().height > 0)
      .sort((a, b) => a.getBoundingClientRect().top - b.getBoundingClientRect().top);
    const out = [];
    for (const r of center.slice(0, n)) {
      const ri = r.getAttribute('data-row-index');
      const left = document.querySelector(`[data-pane="left"].ssg-body-row[data-row-index="${ri}"]`);
      out.push([ri, r.getAttribute('aria-rowindex'), left ? left.textContent : null, r.textContent.slice(0, 30)]);
    }
    return out;
  }, n);
}

async function changes(page, grid = 'orders') {
  return page.evaluate((g) => {
    const c = window.__h[g].getChanges();
    return {
      rowCount: c.rowCount,
      cellCount: c.cellCount,
      rows: c.rows.map((r) => `${r.rowKey}:${r.columnKeys.join('+')}`),
      added: (c.added || []).map((a) => a.rowKey),
      removed: (c.removed || []).map((a) => a.rowKey),
    };
  }, grid);
}

async function pagerButtons(page) {
  return page.evaluate(() => [...document.querySelectorAll('.ssg-pager button, .ssg-pager select')].map((b) => `${b.tagName}:${b.getAttribute('aria-label') || ''}:${b.textContent}:${b.getAttribute('aria-current') || ''}:${b.disabled ? 'dis' : ''}`));
}

async function clickPager(page, name) {
  await page.locator('.ssg-pager').getByRole('button', { name, exact: true }).click();
  await page.waitForTimeout(250);
}

module.exports = { ...L, pageInfo, visibleRows, changes, pagerButtons, clickPager };
